import { FlashRecord, Hub, type DeviceType, type FlashStatus } from "../models/index.js";

export interface CreateFlashRecordInput {
  deviceType: DeviceType;
  deviceMac?: string | null;
  parentHubId?: number | null;
  firmwareVersion: string;
  status: FlashStatus;
  errorMessage?: string | null;
}

export const flashRecordService = {
  list: () => FlashRecord.findAll({
    include: [{ model: Hub, as: "parentHub", attributes: ["id", "name", "macAddress"] }],
    order: [["createdAt", "DESC"]],
    limit: 50,
  }),

  create: (input: CreateFlashRecordInput) => FlashRecord.create({
    ...input,
    deviceMac: input.deviceMac?.toUpperCase() ?? null,
    parentHubId: input.parentHubId ?? null,
    errorMessage: input.errorMessage ?? null,
  }),
};
