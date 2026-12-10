export interface ErrorBody {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
}

export class HttpError extends Error {
  public status: number;
  public code: string;
  public details: unknown;

  public constructor(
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
  let message = "Erreur interne";
  if (process.env["NODE_ENV"] !== "production" && error instanceof Error) {
    message = error.message;
  }
  return new HttpError(500, "INTERNAL_ERROR", message);
}
