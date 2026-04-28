import express from "express";
import { sgRequest } from "../utils/apiClient.mjs";

const router = express.Router();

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
        fields: ["this_file", "filename", "content_type", "attachment_links"],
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

        // -- MIGHT NEED TO ADD SKIPPING AUTO-GENERATED SHOTGRID FILES -- 

        if(coveredIds.has(attachment.id)){
            covered.push(attachment.id);
        } else {
            notCovered.push({
                id: attachment.id,
                filename: attachment.attributes.filename,
                content_type: attachment.attributes.content_type,
                url: attachment.attributes.this_file.url ?? null,
            });
        }
    }
    //format output including missing files
    const output = {
        totalAttachments: attachments.length,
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
