import { describe, expect, it } from "vitest";

import type { SessionCreateRequest, StreamSettings } from "@shared/gfn";
import { buildClaimRequestBody, buildSessionRequestBody } from "./cloudmatchSessionRequest";

const settings = {
  resolution: "1920x1080",
  fps: 60,
  maxBitrateMbps: 75,
  codec: "H264",
  colorQuality: "8bit_420",
  keyboardLayout: "en-US_qwerty",
  gameLanguage: "en_US",
  enableL4S: false,
  enableCloudGsync: false,
} as StreamSettings;

describe("CloudMatch browser WebRTC session requests", () => {
  it("creates new sessions with the browser platform and WebRTC metadata", () => {
    const input = {
      appId: "12345",
      internalTitle: "Fortnite",
      zone: "prod",
      settings,
    } as SessionCreateRequest;
    const body = buildSessionRequestBody(input, "fixture-device-id");

    expect(body.sessionRequestData.clientPlatformName).toBe("browser");
    expect(body.sessionRequestData.metaData).toContainEqual({
      key: "GSStreamerType",
      value: "WebRTC",
    });
  });

  it("resumes sessions with the browser platform and WebRTC metadata", () => {
    const body = buildClaimRequestBody("fixture-session", "12345", settings, 1, false) as {
      sessionRequestData: {
        clientPlatformName: string;
        metaData: Array<{ key: string; value: string }>;
      };
    };

    expect(body.sessionRequestData.clientPlatformName).toBe("browser");
    expect(body.sessionRequestData.metaData).toContainEqual({
      key: "GSStreamerType",
      value: "WebRTC",
    });
  });
});
