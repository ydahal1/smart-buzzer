import { Router } from "express";
import { flashRecordController } from "../controllers/flash-record.controller.js";

export const flashRecordRouter = Router();
flashRecordRouter.get("/", flashRecordController.list);
flashRecordRouter.post("/", flashRecordController.create);
