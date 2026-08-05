import { randomInt } from "node:crypto";
import { Hub } from "../models/index.js";

export interface SaveHubInput {
  macAddress: string;
  firmwareVersion: string;
}

const HUB_ID_PATTERN = /^\d{4}$/;

async function generateUniqueHubId(reserved = new Set<string>()): Promise<string> {
  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const candidate = String(randomInt(1000, 10000));
    if (!reserved.has(candidate) && !(await Hub.findOne({ where: { name: candidate } }))) return candidate;
  }
  throw new Error("Unable to allocate a unique HUB ID");
}

export const hubService = {
  list: () => Hub.findAll({ order: [["lastFlashedAt", "DESC"]] }),

  async save(input: SaveHubInput) {
    const macAddress = input.macAddress.toUpperCase();
    const existing = await Hub.findOne({ where: { macAddress } });
    if (existing) {
      existing.set({ firmwareVersion: input.firmwareVersion, lastFlashedAt: new Date() });
      return existing.save();
    }

    const hub = await Hub.create({
      ...input,
      macAddress,
      name: await generateUniqueHubId(),
      lastFlashedAt: new Date(),
    });
    return hub;
  },

  async enforceDefaultNames() {
    const hubs = await Hub.findAll({ order: [["id", "ASC"]] });
    const reserved = new Set<string>();
    for (const hub of hubs) {
      if (HUB_ID_PATTERN.test(hub.name) && !reserved.has(hub.name)) {
        reserved.add(hub.name);
        continue;
      }
      hub.name = await generateUniqueHubId(reserved);
      reserved.add(hub.name);
      await hub.save();
    }
  },

  async remove(id: number) {
    const deleted = await Hub.destroy({ where: { id } });
    return deleted > 0;
  },
};
