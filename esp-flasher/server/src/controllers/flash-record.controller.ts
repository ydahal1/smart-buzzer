import type { Request, Response } from "express";
import { z } from "zod";
import { flashRecordService } from "../services/flash-record.service.js";

const createSchema = z.object({
  deviceType: z.enum(["hub", "pod"]),
  deviceMac: z.string().regex(/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i).nullable().optional(),
  parentHubId: z.number().int().positive().nullable().optional(),
  firmwareVersion: z.string().trim().min(1).max(32),
  status: z.enum(["success", "failed"]),
  errorMessage: z.string().max(2000).nullable().optional(),
});

export const flashRecordController = {
  async list(_request: Request, response: Response) {
    response.json({ data: await flashRecordService.list() });
  },

  async create(request: Request, response: Response) {
    response.status(201).json({ data: await flashRecordService.create(createSchema.parse(request.body)) });
  },
};
