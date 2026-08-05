import { Router } from "express";
import { hubRouter } from "./hub.routes.js";
import { flashRecordRouter } from "./flash-record.routes.js";
import { podRouter } from "./pod.routes.js";

export const apiRouter = Router();
apiRouter.get("/health", (_request, response) => response.json({ status: "ok" }));
apiRouter.use("/hubs", hubRouter);
apiRouter.use("/pods", podRouter);
apiRouter.use("/flash-records", flashRecordRouter);
