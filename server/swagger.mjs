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
};

const routesGlob = path.join(__dirname, "routes", "*.mjs").replace(/\\/g, "/");

const options = {
  definition: swaggerDefinition,
  apis: [routesGlob],
};

const swaggerSpec = swaggerJSDoc(options);

export default swaggerSpec;
