import type { ErrorRequestHandler, RequestHandler } from "express";

/**
 * Every API error is answered as `{ error: { code, message } }`: `code` is
 * stable and machine-readable, `message` is for humans. Optional `details`
 * (such as how many units are available) sit beside them and never override them.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const apiNotFound: RequestHandler = (req, _res, next) => {
  // The path only: on Vercel the rewrite to the Function appends a ?path= query.
  const path = req.originalUrl.split("?")[0];
  next(new AppError(404, "not_found", `No API route for ${req.method} ${path}`));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.status).json({
      error: { ...error.details, code: error.code, message: error.message },
    });
    return;
  }

  if (isBodyParseError(error)) {
    res.status(400).json({
      error: { code: "invalid_json", message: "The request body isn't valid JSON." },
    });
    return;
  }

  console.error(error);
  res.status(500).json({
    error: { code: "internal_error", message: "Something went wrong on our side. Please try again." },
  });
};

function isBodyParseError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    (error as { type: unknown }).type === "entity.parse.failed"
  );
}
