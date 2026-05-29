import express from "express";
import axios from "axios";
import archiver from "archiver";
import fs from "fs";
import path from "path";
import { pipeline } from "node:stream/promises";
import { sgRequest } from "../utils/apiClient.mjs";

/**
 * Express router for attachment download and cross-reference endpoints.
 * @type {import('express').Router}
 */
const router = express.Router();
const STREAM_TIMEOUT_MS = 60_000;
const STREAM_MAX_BYTES = 1024 * 1024 * 1024;
const ZIP_CONCURRENCY = 3;

/**
 * Validate that a hostname is an AWS S3 host.
 * @param {string} hostname
 * @returns {boolean}
 */
function isAllowedS3Host(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'amazonaws.com' || host.endsWith('.amazonaws.com');
}

/**
 * Sanitize a download filename for Content-Disposition.
 * @param {string} name
 * @returns {string}
 */
function sanitizeDownloadName(name) {
  const safe = String(name || 'download')
    .replace(/[\r\n"]/g, '')
    .replace(/[/\\]/g, '_')
    .trim();
  return safe || 'download';
}

/**
 * Sanitize a zip path segment to avoid traversal and invalid characters.
 * @param {string} value
 * @returns {string}
 */
function sanitizeZipPart(value) {
  const safe = String(value || '')
    .replace(/\.\.+/g, '_')
    .replace(/[/\\]/g, '_')
    .replace(/[\r\n]/g, '')
    .trim();
  return safe || 'untitled';
}

/**
 * Check that a target path stays within a base directory.
 * @param {string} baseDir
 * @param {string} targetPath
 * @returns {boolean}
 */
function isPathWithinBase(baseDir, targetPath) {
  const relative = path.relative(baseDir, targetPath);
  return !!relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}

/**
 * Run async work for a list of items with a fixed concurrency limit.
 * @template T
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T) => Promise<void>} worker
 * @returns {Promise<void>}
 */
async function runWithLimit(items, limit, worker) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (!item) return;
      await worker(item);
    }
  });

  await Promise.all(workers);
}

// code referenced: https://stackoverflow.com/questions/71534322/http-stream-using-axios-node-js
// https://dev.to/devin-rosario/how-to-nodejs-send-file-from-server-to-client-quickly-4267#:~:text=Can%20I%20stream%20a%20file,%23%23%20Additional%20Frequently%20Asked%20Questions

// Usage from frontend: GET /attachments/download?url=<file_url>&filename=<name>
/**
 * GET /api/v1/attachments/download
 * Proxy a single S3 file for download.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/attachments/download:
 *   get:
 *     summary: Download attachment
 *     description: Proxy a single S3 file for download.
 *     tags:
 *       - Attachments
 *     parameters:
 *       - in: query
 *         name: url
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: filename
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File stream
 *         content:
 *           application/octet-stream:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: Invalid request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *       502:
 *         description: Failed to download file
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.get('/download', async (req, res) => {
  try {
    const url = String(req.query.url || '');
    if (!url) {
      return res.status(400).json({ error: 'Missing url query parameter' });
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(url);
    } catch {
      return res.status(400).json({ error: 'Invalid url' });
    }

    // Minimal allowlist: only proxy Amazon S3-style hosts.
    if (!isAllowedS3Host(parsedUrl.hostname)) {
      return res.status(400).json({ error: 'Only S3 urls are allowed' });
    }

    const filename = sanitizeDownloadName(req.query.filename);

    const upstream = await axios.get(parsedUrl.toString(), {
      responseType: 'stream',
      timeout: STREAM_TIMEOUT_MS,
      maxContentLength: STREAM_MAX_BYTES,
      maxBodyLength: STREAM_MAX_BYTES,
      //maxRedirects: 5,
      // If the frontend supplies Authorization to *this* API, forward it.
      //Authorization: `Bearer ${token}`
      //validateStatus: (status) => status >= 200 && status < 300,
    });

    const contentType = upstream.headers?.['content-type'] || 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await pipeline(upstream.data, res);
  } catch (error) {
    console.error(error.response?.data || error.message);
    if (!res.headersSent) {
      res.status(502).json({ error: 'Failed to download file' });
    }
  }
});


/**
 * POST /api/v1/attachments/download/zip
 * Stream a zip of selected attachment files.
 * Body: { files: [{ url, filename }], zipName: string }
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/attachments/download/zip:
 *   post:
 *     summary: Download zip of attachments
 *     description: Streams a zip archive of selected files.
 *     tags:
 *       - Attachments
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               zipName:
 *                 type: string
 *               files:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                     filename:
 *                       type: string
 *     responses:
 *       200:
 *         description: Zip file stream
 *         content:
 *           application/zip:
 *             schema:
 *               type: string
 *               format: binary
 *       400:
 *         description: No files provided
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post("/download/zip", async (req, res) => {
  const { files, zipName } = req.body;

  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: "No files provided" });
  }

  const safeName = sanitizeZipPart(zipName || "files");
  //set headers for zip file download
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}.zip"`);

  // archiver code referenced from: https://www.archiverjs.com/docs/quickstart/
  
  //create archive & set compression level
  const archive = archiver('zip', { zlib: { level: 6 } });
  //pipe archive data to response
  archive.pipe(res);

  await runWithLimit(files, ZIP_CONCURRENCY, async ({ url, filename }) => {
    try{
      const parsedUrl = new URL(url);
      if(!isAllowedS3Host(parsedUrl.hostname)) return; //skip non-aws urls for security
      //fetch s3 file as stream
      const upstream = await axios.get(parsedUrl.toString(), {
        responseType: 'stream',
        timeout: STREAM_TIMEOUT_MS,
        maxContentLength: STREAM_MAX_BYTES,
        maxBodyLength: STREAM_MAX_BYTES,
      }); 
      //append to zip archive with correct path
      const entryName = sanitizeZipPart(filename);
      archive.append(upstream.data, { name: `${safeName}/${entryName}` });
    } catch (error) {
      console.error(`Skipping ${filename}:`, error.message);
    }
  });
  //done appending files, finalize the archive
  await archive.finalize();
});


/**
 * POST /api/v1/attachments/download/batch
 * Download selected files to a server-side directory sequentially.
 * Body: { files: [{ url, filename }], downloadDir: string }
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/attachments/download/batch:
 *   post:
 *     summary: Download attachments to server
 *     description: Downloads selected files into a server directory.
 *     tags:
 *       - Attachments
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               downloadDir:
 *                 type: string
 *               files:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                     filename:
 *                       type: string
 *     responses:
 *       200:
 *         description: Batch download results
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/BatchDownloadResponse"
 *       400:
 *         description: Invalid request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post("/download/batch", async (req, res) => {
  const { files, downloadDir } = req.body;

  if (!Array.isArray(files) || !downloadDir) {
    return res.status(400).json({ error: "No files or download directory provided" });
  }

  const results = [];

  for (const { url, filename } of files) {
    try{
      const parsedUrl = new URL(url);
      //skip non-aws urls for security
      if(!isAllowedS3Host(parsedUrl.hostname)){
        results.push({ filename, success: "false", error: "Invalid URL" });
        continue;
      }; 
      //fetch s3 file as stream
      const upstream = await axios.get(parsedUrl.toString(), {
        responseType: 'stream',
        timeout: STREAM_TIMEOUT_MS,
        maxContentLength: STREAM_MAX_BYTES,
        maxBodyLength: STREAM_MAX_BYTES,
      }); 
      const baseDir = path.resolve(downloadDir);
      const destPath = path.resolve(baseDir, String(filename || 'download'));
      if (!isPathWithinBase(baseDir, destPath)) {
        results.push({ filename, success: "false", error: "Invalid filename" });
        continue;
      }
      await pipeline(upstream.data, fs.createWriteStream(destPath));
      results.push({ filename, success: "true" });
    } catch (error) {
      console.error(`Skipping ${filename}:`, error.message);
      results.push({ filename, success: "false", error: error.message });
    }
  }
  res.json({ results });
});

// Cross-reference attachments vs versions
/**
 * POST /api/v1/attachments/:projectId/crossreference
 * Compare attachments with version movies and return missing files.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/attachments/{projectId}/crossreference:
 *   post:
 *     summary: Cross-reference attachments
 *     description: Compare attachments with version movies and return missing files.
 *     tags:
 *       - Attachments
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Cross-reference results
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/CrossReferenceResponse"
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Failed to run cross-reference
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post("/:projectId/crossreference", async (req, res) => {
  const token = req.headers.authorization;

  try {
    const { projectId } = req.params;
    const filters = [["project.Project.id", "is", parseInt(projectId)]];

    //fetch versions and attachments in parallel
    const [versions, attachments] = await Promise.all([
      sgRequest(token, "/entity/versions/_search", {
        filters,
        fields: ["sg_uploaded_movie"],
        page: {"size":500, "number":1},
        sort: ["code"]
      }),
      sgRequest(token, "/entity/attachments/_search", {
        filters,
        fields: ["this_file", "filename", "content_type", "attachment_links", "image"],
        page: {"size":500, "number":1},
        sort: ["code"]
      })
    ]);

    //all attachment IDs covered by a version already
    const coveredIds = new Set(versions.data.map(v => v.attributes.sg_uploaded_movie?.id).filter(id => id));

    const covered = [];
    const notCovered = [];

    //if attachment is not covered by any version, add to notCovered list
    for(const attachment of attachments.data){

        const name = attachment.attributes.filename ?? '';
        const type = attachment.attributes.content_type ?? '';
        const image = attachment.attributes.image ?? null;

        // skip auto-generated ShotGrid files
        if (type === 'video/webm' || name.includes('_filmstrip') || name.match(/^[a-f0-9]{16}_/)) continue;
        if (!attachment.attributes.this_file?.url) continue;

        if(coveredIds.has(attachment.id)){
            covered.push(attachment.id);
        } else {
            notCovered.push({
                id: attachment.id,
                filename: attachment.attributes.filename,
                content_type: attachment.attributes.content_type,
                url: attachment.attributes.this_file.url ?? null,
                image: image
            });
        }
    }
    //format output including missing files
    const output = {
      totalAttachments: attachments.data.length,
      coveredAttachments: covered.length,
      notCoveredAttachments: notCovered.length,
      missingFiles: notCovered
    };
    
    res.json(output);
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.status(500).json({ error: "Failed to run cross-reference" });
  }
});

export default router;
