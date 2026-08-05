import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4100),
  databasePath: path.resolve(projectRoot, process.env.DATABASE_PATH ?? "server/data/flasher.sqlite"),
  projectRoot,
};
