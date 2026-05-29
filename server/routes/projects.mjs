import express from "express";
import axios from "axios";
import archiver from "archiver";
import { sgRequest } from "../utils/apiClient.mjs";

/**
 * Express router for project listing and download endpoints.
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

/**
 * POST /api/v1/projects
 * List projects with basic metadata.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/projects:
 *   post:
 *     summary: List projects
 *     description: Returns projects with basic metadata.
 *     tags:
 *       - Projects
 *     responses:
 *       200:
 *         description: Project list
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ProjectListResponse"
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Failed to fetch projects
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post("/", async (req, res) => {
  const token = req.headers.authorization;

  try {
    const projects = await sgRequest(token, "/entity/projects/_search", {
      filters: [],
      fields: ["id", "name", "created_at", "created_by", "tags", "image"],
    });

    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});

/**
 * POST /api/v1/projects/:projectId/download
 * Stream a zip containing project versions and attachments.
 * Body: { projectName: string }
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/projects/{projectId}/download:
 *   post:
 *     summary: Download project zip
 *     description: Streams a zip of project versions and attachments.
 *     tags:
 *       - Projects
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               projectName:
 *                 type: string
 *     responses:
 *       200:
 *         description: Zip file stream
 *         content:
 *           application/zip:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: No downloadable files found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Failed to download projects
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post("/:projectId/download", async (req, res) => {
  const token = req.headers.authorization;
  const { projectId } = req.params;
  const projectName = req.body.projectName || `project_${projectId}`;
  const safeProjectName = sanitizeZipPart(projectName);

  try {
    const filters = [["project.Project.id", "is", parseInt(projectId)]];

    //fetch versions and attachments in parallel
    const [versions, attachments] = await Promise.all([
      sgRequest(token, "/entity/versions/_search", {
        filters,
        fields: ["code", "sg_uploaded_movie", "user", "tags"],
        page: {"size":500, "number":1},
        sort: ["code"]
      }),
      sgRequest(token, "/entity/attachments/_search", {
        filters,
        fields: ["this_file", "filename", "content_type", "attachment_links"],
        page: {"size":500, "number":1},
        sort: ["code"]
      })
    ]);

    const coveredIds = new Set();
    const files = [];

    addVersions(versions, files, safeProjectName, coveredIds);
    addAttachments(attachments, files, safeProjectName, coveredIds);

    if (files.length === 0) {
      return res.status(404).json({ error: "No downloadable files found for this project" });
    }

    //set headers for zip file download
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeProjectName}.zip"`);

    // archiver code referenced from: https://www.archiverjs.com/docs/quickstart/

    //create archive & set compression level
    const archive = archiver('zip', { zlib: { level: 6 } });
    //pipe archive data to response
    archive.pipe(res);

    await runWithLimit(files, ZIP_CONCURRENCY, async ({ url, archivePath }) => {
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
        archive.append(upstream.data, { name: archivePath });
      } catch (error) {
        console.error(`Skipping ${archivePath}:`, error.message);
      }
    });
    //done appending files, finalize the archive
    await archive.finalize();
  } catch (error) {
    console.error(error.response?.data || error.message);
    if(!res.headersSent){
      res.status(500).json({ error: "Failed to download projects" });
    }
  }
});

/**
 * Add version movie files to the zip manifest.
 * @param {any} versions
 * @param {{ url: string, archivePath: string }[]} files
 * @param {string} projectName
 * @param {Set<number>} coveredIds
 */
function addVersions(versions, files, projectName, coveredIds){
  for(const version of versions.data){
    const movie = version.attributes.sg_uploaded_movie;
    if(!movie?.id) continue;
    coveredIds.add(movie.id);

    //getting names for subdirectories
    const student = version.relationships.user.data?.name ?? "Unknown";
    const tags = (version.relationships.tags?.data ?? []).map(tag => tag.name);
    //if multiple tags, use first one as folder name
    const tagFolder = tags.length > 0 ? tags[0] : "Untagged";
    const filename = movie.name ?? "untitled";
    const ext = filename.includes(".")
      ? filename.slice(filename.lastIndexOf(".") + 1).toLowerCase()
      : "unknown";

    const safeStudent = sanitizeZipPart(student);
    const safeTag = sanitizeZipPart(tagFolder);
    const safeExt = sanitizeZipPart(ext);
    const safeFilename = sanitizeZipPart(filename);

    files.push({
      url: movie.url,
      archivePath: `${projectName}/${safeStudent}/${safeTag}/${safeExt}/${safeFilename}`,
    });
  }
}

/**
 * Add attachment files to the zip manifest.
 * @param {any} attachments
 * @param {{ url: string, archivePath: string }[]} files
 * @param {string} projectName
 * @param {Set<number>} coveredIds
 */
function addAttachments(attachments, files, projectName, coveredIds){
  for(const attachment of attachments.data){
    if(coveredIds.has(attachment.id)) continue;

    const name = attachment.attributes.filename ?? 'untitled';

    if (
      attachment.attributes.content_type === 'video/webm' ||
      name.includes('_filmstrip') ||
      name.match(/^[a-f0-9]{16}_/)
    ) continue;
    if (!attachment.attributes.this_file?.url) continue;

    const safeName = sanitizeZipPart(name);

    files.push({
      url: attachment.attributes.this_file.url,
      archivePath: `${projectName}/Attachments/${safeName}`,
    })
  }
}

export default router;
