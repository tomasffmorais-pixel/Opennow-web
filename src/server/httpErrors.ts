import { isSessionError } from "./gfn/errorCodes";

export interface HttpErrorBody {
  error: string;
  title?: string;
  errorType?: string;
  providerStatusCode?: number;
  providerStatusDescription?: string;
  unifiedErrorCode?: number;
  sessionErrorCode?: number;
  gfnErrorCode?: number;
}

function isHttpErrorStatus(value: unknown): value is number {
  return typeof value === "number"
    && Number.isInteger(value)
    && value >= 400
    && value <= 599;
}

/**
 * CloudMatch application status codes are not HTTP status codes.
 * For example, CloudMatch statusCode=4 is NVIDIA's ServerInternalError;
 * when it arrives inside an HTTP 200 response, expose it as an upstream 502.
 */
export function getHttpStatusForError(error: unknown): number {
  if (isSessionError(error)) {
    return isHttpErrorStatus(error.httpStatus) ? error.httpStatus : 502;
  }

  if (error && typeof error === "object" && "statusCode" in error) {
    const statusCode = error.statusCode;
    if (isHttpErrorStatus(statusCode)) {
      return statusCode;
    }
  }

  return 500;
}

export function toHttpErrorBody(error: unknown): HttpErrorBody {
  if (isSessionError(error)) {
    return {
      error: error.message,
      title: error.title,
      errorType: error.errorType,
      providerStatusCode: error.statusCode,
      ...(error.statusDescription ? { providerStatusDescription: error.statusDescription } : {}),
      ...(error.unifiedErrorCode !== undefined ? { unifiedErrorCode: error.unifiedErrorCode } : {}),
      ...(error.sessionErrorCode !== undefined ? { sessionErrorCode: error.sessionErrorCode } : {}),
      gfnErrorCode: error.gfnErrorCode,
    };
  }

  return {
    error: error instanceof Error ? error.message : "Unexpected server error.",
  };
}
