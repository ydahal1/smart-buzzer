import { Router } from "express";
import { podController } from "../controllers/pod.controller.js";

export const podRouter = Router();
podRouter.get("/", podController.list);
podRouter.post("/", podController.save);
podRouter.delete("/:id", podController.remove);
