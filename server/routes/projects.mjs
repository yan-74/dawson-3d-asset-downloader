import express from "express";
import { sgRequest } from "../utils/apiClient.mjs";

const router = express.Router();

router.post("/", async (req, res) => {
  const token = req.headers.authorization;

  try {
    const projects = await sgRequest(token, "/entity/projects/_search", {
      filters: [],
      fields: ["id", "name", "created_at", "created_by", "tags"],
    });

    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});

/*
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const filters = [["id", "is", parseInt(id)]];

    const projects = await sgRequest("/entity/projects/_search", {
      filters,
      fields: ["id", "name"],
    });

    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});
*/

export default router;
