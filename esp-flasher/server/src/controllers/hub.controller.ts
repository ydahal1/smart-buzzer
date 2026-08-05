import type { Request, Response } from "express";
import { z } from "zod";
import { hubService } from "../services/hub.service.js";

const macAddress = z.string().regex(/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i, "Invalid MAC address");
const saveHubSchema = z.object({
  macAddress,
  firmwareVersion: z.string().trim().min(1).max(32),
}).strict();

export const hubController = {
  async list(_request: Request, response: Response) {
    response.json({ data: await hubService.list() });
  },

  async save(request: Request, response: Response) {
    const input = saveHubSchema.parse(request.body);
    response.status(201).json({ data: await hubService.save(input) });
  },

  async remove(request: Request, response: Response) {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    const removed = await hubService.remove(id);
    response.status(removed ? 204 : 404).end();
  },
};
