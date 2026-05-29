import express from "express";
import { sgRequest } from "../utils/apiClient.mjs";

/**
 * Express router for version listing endpoints.
 * @type {import('express').Router}
 */
const router = express.Router();

/**
 * POST /api/v1/versions/:projectId
 * Return project versions with movie metadata and thumbnail info.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
/**
 * @openapi
 * /v1/versions/{projectId}:
 *   post:
 *     summary: List project versions
 *     description: Returns version metadata for a project.
 *     tags:
 *       - Versions
 *     parameters:
 *       - in: path
 *         name: projectId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Version list
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/VersionsResponse"
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Failed to fetch versions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ErrorResponse"
 */
router.post("/:projectId", async (req, res) => {
  const token = req.headers.authorization;

  try {
    const { projectId } = req.params;
    const filters = [["project.Project.id", "is", parseInt(projectId)]];

    const versions = await sgRequest(token, "/entity/versions/_search", {
      filters,
      //ADD "image" to fields to get thumbnail urls
      fields: ["code", "sg_uploaded_movie", "user", "playlists", "tags", "image"],
      page: {"size":500, "number":1},
      sort: ["code"]
    });

    const output = versions.data
        .filter(version => version.attributes.sg_uploaded_movie)  //only include versions with sg_uploaded_movie
        .map(version => ({
            //map shotgrid structure into clean object
            id: version.id,
            name: version.attributes.code,
            filename: version.attributes.sg_uploaded_movie.name,
            url: version.attributes.sg_uploaded_movie.url,
            //useful for crosschecking with attachment endpoint
            attachmentId: version.attributes.sg_uploaded_movie.id,
            student: version.relationships.user.data?.name ?? null,
            playlists: (version.relationships.playlists?.data ?? []).map(pl => pl.name),
  			    tags: (version.relationships.tags?.data ?? []).map(tag => tag.name),
            image: version.attributes?.image ?? null
        }));

    res.json({count: output.length, data: output});
  } catch (error) {
    console.error(error.response?.data || error.message);
    res.status(500).json({ error: "Failed to fetch versions" });
  }
});

export default router;
