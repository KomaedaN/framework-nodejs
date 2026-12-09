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
