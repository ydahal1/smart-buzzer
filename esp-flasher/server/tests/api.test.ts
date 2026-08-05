import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "smart-buzzer-flasher-"));
process.env.DATABASE_PATH = path.join(testDirectory, "test.sqlite");
process.env.NODE_ENV = "test";

const { app } = await import("../src/app.js");
const { sequelize } = await import("../src/config/database.js");
await import("../src/models/index.js");

beforeAll(async () => sequelize.sync({ force: true }));
afterAll(async () => {
  await sequelize.close();
  fs.rmSync(testDirectory, { recursive: true, force: true });
});

describe("device registry API", () => {
  it("creates and lists a HUB", async () => {
    const create = await request(app).post("/api/hubs").send({
      macAddress: "8C:94:DF:61:65:14",
      firmwareVersion: "1.0.0",
    });
    expect(create.status).toBe(201);
    expect(create.body.data.name).toMatch(/^\d{4}$/);
    expect(create.body.data.macAddress).toBe("8C:94:DF:61:65:14");

    const list = await request(app).get("/api/hubs");
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
  });

  it("rejects an invalid MAC address", async () => {
    const response = await request(app).post("/api/hubs").send({
      macAddress: "not-a-mac",
      firmwareVersion: "1.0.0",
    });
    expect(response.status).toBe(400);
  });

  it("records a POD flash linked to its parent", async () => {
    const hub = (await request(app).get("/api/hubs")).body.data[0];
    const savePod = await request(app).post("/api/pods").send({
      macAddress: "AA:BB:CC:DD:EE:01",
      parentHubId: hub.id,
      firmwareVersion: "1.0.0",
    });
    expect(savePod.status).toBe(201);

    const pods = await request(app).get("/api/pods");
    expect(pods.body.data[0].name).toMatch(/^\d{4}\.\d{4}$/);
    expect(pods.body.data[0].name.startsWith(`${pods.body.data[0].parentHub.name}.`)).toBe(true);
    expect(pods.body.data[0].parentHub.macAddress).toBe("8C:94:DF:61:65:14");

    const create = await request(app).post("/api/flash-records").send({
      deviceType: "pod",
      deviceMac: "AA:BB:CC:DD:EE:01",
      parentHubId: hub.id,
      firmwareVersion: "1.0.0",
      status: "success",
    });
    expect(create.status).toBe(201);

    const list = await request(app).get("/api/flash-records");
    expect(list.body.data[0].parentHub.name).toMatch(/^\d{4}$/);
  });
});
