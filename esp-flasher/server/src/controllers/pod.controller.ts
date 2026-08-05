import type { Request, Response } from "express";
import { z } from "zod";
import { podService } from "../services/pod.service.js";

const savePodSchema = z.object({
  macAddress: z.string().regex(/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i, "Invalid MAC address"),
  parentHubId: z.number().int().positive(),
  firmwareVersion: z.string().trim().min(1).max(32),
});

export const podController = {
  async list(_request: Request, response: Response) {
    response.json({ data: await podService.list() });
  },

  async save(request: Request, response: Response) {
    response.status(201).json({ data: await podService.save(savePodSchema.parse(request.body)) });
  },

  async remove(request: Request, response: Response) {
    const id = z.coerce.number().int().positive().parse(request.params.id);
    response.status((await podService.remove(id)) ? 204 : 404).end();
  },
};
