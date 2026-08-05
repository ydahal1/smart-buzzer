import { randomInt } from "node:crypto";
import type { IncludeOptions } from "sequelize";
import { Hub, Pod } from "../models/index.js";

export interface SavePodInput {
  macAddress: string;
  parentHubId: number;
  firmwareVersion: string;
}

const POD_ID_PATTERN = /^\d{4}\.\d{4}$/;

const includeParent: IncludeOptions = {
  model: Hub,
  as: "parentHub",
  attributes: ["id", "name", "macAddress"],
};

async function generateUniquePodId(hubId: string, reserved = new Set<string>()): Promise<string> {
  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const candidate = `${hubId}.${randomInt(1000, 10000)}`;
    if (!reserved.has(candidate) && !(await Pod.findOne({ where: { name: candidate } }))) return candidate;
  }
  throw new Error("Unable to allocate a unique POD ID");
}

export const podService = {
  list: () => Pod.findAll({ include: [includeParent], order: [["lastFlashedAt", "DESC"]] }),

  async save(input: SavePodInput) {
    const parentHub = await Hub.findByPk(input.parentHubId);
    if (!parentHub) throw new Error("Selected parent HUB no longer exists");

    const macAddress = input.macAddress.toUpperCase();
    let pod = await Pod.findOne({ where: { macAddress } });
    if (pod) {
      const oldSuffix = POD_ID_PATTERN.test(pod.name) ? pod.name.slice(5) : null;
      const preferredName = oldSuffix ? `${parentHub.name}.${oldSuffix}` : null;
      const nameInUse = preferredName
        ? await Pod.findOne({ where: { name: preferredName } })
        : null;
      pod.set({
        ...input,
        name: preferredName && (!nameInUse || nameInUse.id === pod.id)
          ? preferredName
          : await generateUniquePodId(parentHub.name),
        macAddress,
        lastFlashedAt: new Date(),
      });
      await pod.save();
    } else {
      pod = await Pod.create({
        ...input,
        name: await generateUniquePodId(parentHub.name),
        macAddress,
        lastFlashedAt: new Date(),
      });
    }
    return Pod.findByPk(pod.id, { include: [includeParent] });
  },

  async enforceDefaultNames() {
    const pods = await Pod.findAll({ include: [includeParent], order: [["id", "ASC"]] });
    const reserved = new Set<string>();
    for (const pod of pods) {
      const hubId = pod.parentHub?.name ?? "0000";
      if (POD_ID_PATTERN.test(pod.name) && pod.name.startsWith(`${hubId}.`) && !reserved.has(pod.name)) {
        reserved.add(pod.name);
        continue;
      }
      pod.name = await generateUniquePodId(hubId, reserved);
      reserved.add(pod.name);
      await pod.save();
    }
  },

  async remove(id: number) {
    return (await Pod.destroy({ where: { id } })) > 0;
  },
};
