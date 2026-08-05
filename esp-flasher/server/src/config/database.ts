import fs from "node:fs";
import path from "node:path";
import { Sequelize } from "sequelize";
import { env } from "./env.js";

fs.mkdirSync(path.dirname(env.databasePath), { recursive: true });

export const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: env.databasePath,
  logging: false,
  define: {
    underscored: true,
    timestamps: true,
  },
});
