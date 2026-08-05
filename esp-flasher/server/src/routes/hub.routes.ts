import { Router } from "express";
import { hubController } from "../controllers/hub.controller.js";

export const hubRouter = Router();
hubRouter.get("/", hubController.list);
hubRouter.post("/", hubController.save);
hubRouter.delete("/:id", hubController.remove);
