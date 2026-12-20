import { describe, expect, it } from "vitest";

import { SessionError } from "./gfn/errorCodes";
import { getHttpStatusForError, toHttpErrorBody } from "./httpErrors";

describe("HTTP error mapping", () => {
  it("maps a CloudMatch application error in an HTTP 200 response to 502", () => {
    const error = SessionError.fromResponse(200, JSON.stringify({
      requestStatus: {
        statusCode: 4,
        statusDescription: "ServerInternalError",
      },
    }));

    expect(getHttpStatusForError(error)).toBe(502);
    expect(toHttpErrorBody(error)).toMatchObject({
      errorType: "ServerInternalError",
      providerStatusCode: 4,
      providerStatusDescription: "ServerInternalError",
    });
  });

  it("preserves an actual upstream HTTP error status", () => {
    const error = SessionError.fromResponse(503, "{}");

    expect(getHttpStatusForError(error)).toBe(503);
  });

  it("preserves valid application HTTP status codes", () => {
    expect(getHttpStatusForError(Object.assign(new Error("Forbidden"), { statusCode: 403 }))).toBe(403);
    expect(getHttpStatusForError(Object.assign(new Error("Rate limited"), { statusCode: 429 }))).toBe(429);
  });

  it("never passes NVIDIA application status codes to Express as HTTP statuses", () => {
    expect(getHttpStatusForError(Object.assign(new Error("CloudMatch failure"), { statusCode: 4 }))).toBe(500);
  });

  it("falls back to HTTP 500 for unknown errors", () => {
    expect(getHttpStatusForError(new Error("Unexpected"))).toBe(500);
    expect(toHttpErrorBody("unexpected")).toEqual({ error: "Unexpected server error." });
  });
});
