import path from "node:path";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.js";
import { errorHandler } from "./middleware/error-handler.js";

export const app = express();
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(pinoHttp());
app.use(express.json({ limit: "100kb" }));
app.use("/api", apiRouter);

if (env.nodeEnv === "production") {
  const dist = path.join(env.projectRoot, "dist");
  app.use(express.static(dist));
  app.get("/{*path}", (_request, response) => response.sendFile(path.join(dist, "index.html")));
}

app.use(errorHandler);
