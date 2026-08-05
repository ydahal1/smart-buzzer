import "./models/index.js";
import { app } from "./app.js";
import { sequelize } from "./config/database.js";
import { env } from "./config/env.js";
import { hubService } from "./services/hub.service.js";
import { podService } from "./services/pod.service.js";
import { runMigrations } from "./config/migrations.js";

async function start() {
  await sequelize.authenticate();
  await sequelize.sync();
  await runMigrations();
  await hubService.enforceDefaultNames();
  await podService.enforceDefaultNames();
  app.listen(env.port, "127.0.0.1", () => {
    console.log(`Smart Buzzer Flasher API listening on http://127.0.0.1:${env.port}`);
  });
}

start().catch((error) => {
  console.error("Unable to start server", error);
  process.exit(1);
});
