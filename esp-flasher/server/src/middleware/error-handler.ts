import type { ErrorRequestHandler } from "express";
import { ValidationError } from "sequelize";
import { ZodError } from "zod";

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  void _next;
  if (error instanceof ZodError) {
    response.status(400).json({ error: "Validation failed", details: error.issues });
    return;
  }
  if (error instanceof ValidationError) {
    response.status(409).json({ error: error.message });
    return;
  }
  if (error instanceof Error && error.message === "Selected parent HUB no longer exists") {
    response.status(409).json({ error: error.message });
    return;
  }
  console.error(error);
  response.status(500).json({ error: "Internal server error" });
};
