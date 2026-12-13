export class HttpError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details: unknown = null,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function normalizeError(error: unknown) {
  if (error instanceof HttpError) {
    return error;
  }
  if (process.env["NODE_ENV"] !== "production" && error instanceof Error) {
    return new HttpError(500, "INTERNAL_ERROR", error.message);
  }
  return new HttpError(500, "INTERNAL_ERROR", "Erreur interne");
}
