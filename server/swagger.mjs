import swaggerJSDoc from "swagger-jsdoc";
import path from "path";
import { fileURLToPath } from "url";

//https://medium.com/@sagiweizmann/express-to-impress-documenting-apis-with-swagger-3744e95c1870

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const swaggerDefinition = {
  openapi: "3.0.0",
  info: {
    title: "3D Animation Pipeline API",
    version: "1.0.0",
    description: "API documentation for the 3D Animation Pipeline backend.",
  },
  servers: [{ url: "/api" }],
  components: {
    schemas: {
      ProjectListResponse: {
        type: "object",
        properties: {
          data: {
            type: "array",
            items: { type: "object" },
          },
        },
        example: {
          data: [
            {
              id: 101,
              name: "Animation Project A",
              created_at: "2024-02-01T12:00:00Z",
              created_by: { id: 12, name: "Instructor" },
              tags: [{ id: 5, name: "Final" }],
              image: null,
            },
          ],
        },
      },
      VersionsResponse: {
        type: "object",
        properties: {
          count: { type: "integer" },
          data: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "integer" },
                name: { type: "string" },
                filename: { type: "string" },
                url: { type: "string" },
                attachmentId: { type: "integer" },
                student: { type: ["string", "null"] },
                playlists: { type: "array", items: { type: "string" } },
                tags: { type: "array", items: { type: "string" } },
                image: { type: ["string", "null"] },
              },
            },
          },
        },
        example: {
          count: 1,
          data: [
            {
              id: 501,
              name: "v001",
              filename: "shot_v001.mov",
              url: "https://s3.amazonaws.com/bucket/shot_v001.mov",
              attachmentId: 9001,
              student: "Student Name",
              playlists: ["Review"],
              tags: ["Lighting"],
              image: null,
            },
          ],
        },
      },
      AuthTokenResponse: {
        type: "object",
        properties: {
          token: { type: ["string", "null"] },
        },
        example: { token: "eyJhbGciOi..." },
      },
      LogoutResponse: {
        type: "object",
        properties: {
          success: { type: "boolean" },
          message: { type: "string" },
        },
        example: { success: true, message: "User logged out successfully" },
      },
      BatchDownloadResponse: {
        type: "object",
        properties: {
          results: {
            type: "array",
            items: {
              type: "object",
              properties: {
                filename: { type: "string" },
                success: { type: "string" },
                error: { type: "string" },
              },
            },
          },
        },
        example: {
          results: [
            { filename: "file_a.mov", success: "true" },
            { filename: "file_b.mov", success: "false", error: "Invalid URL" },
          ],
        },
      },
      CrossReferenceResponse: {
        type: "object",
        properties: {
          totalAttachments: { type: "integer" },
          coveredAttachments: { type: "integer" },
          notCoveredAttachments: { type: "integer" },
          missingFiles: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "integer" },
                filename: { type: "string" },
                content_type: { type: "string" },
                url: { type: ["string", "null"] },
                image: { type: ["string", "null"] },
              },
            },
          },
        },
        example: {
          totalAttachments: 4,
          coveredAttachments: 2,
          notCoveredAttachments: 2,
          missingFiles: [
            {
              id: 7001,
              filename: "turntable.mov",
              content_type: "video/quicktime",
              url: "https://s3.amazonaws.com/bucket/turntable.mov",
              image: null,
            },
          ],
        },
      },
      ErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string" },
          message: { type: "string" },
          title: { type: "string" },
        },
        example: { error: "Failed to fetch projects" },
      },
    },
  },
};

const routesGlob = path.join(__dirname, "routes", "*.mjs").replace(/\\/g, "/");

const options = {
  definition: swaggerDefinition,
  apis: [routesGlob],
};

const swaggerSpec = swaggerJSDoc(options);

export default swaggerSpec;
