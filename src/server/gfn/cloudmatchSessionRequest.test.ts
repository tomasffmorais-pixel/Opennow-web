import { describe, expect, it } from "vitest";

import type { SessionCreateRequest, StreamSettings } from "@shared/gfn";
import { buildClaimRequestBody, buildNetworkTestSessionRequestBody, buildSessionRequestBody } from "./cloudmatchSessionRequest";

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
  it("uses the Windows CloudMatch platform for network-test sessions", () => {
    const body = buildNetworkTestSessionRequestBody(settings);
    expect(body.netTestRequestData.clientPlatformName).toBe("windows");
    expect(body.netTestRequestData.netTestProfile).toEqual({
      widthInPixels: 1920,
      heightInPixels: 1080,
      framesPerSecond: 60,
    });
  });

  it("creates new sessions with the Windows CloudMatch platform and WebRTC metadata", () => {
    const input = {
      appId: "12345",
      internalTitle: "Fortnite",
      zone: "prod",
      settings,
      userAge: 16,
    } as SessionCreateRequest & { userAge: number };
    const body = buildSessionRequestBody(input, "fixture-device-id");

    expect(body.sessionRequestData.clientPlatformName).toBe("windows");
    expect(body.sessionRequestData.userAge).toBe(16);
    expect(body.sessionRequestData.metaData).toContainEqual({
      key: "GSStreamerType",
      value: "WebRTC",
    });
  });

  it("resumes sessions with the Windows CloudMatch platform and WebRTC metadata", () => {
    const body = buildClaimRequestBody("fixture-session", "12345", settings, 16, 1, false) as {
      sessionRequestData: {
        clientPlatformName: string;
        userAge: number;
        metaData: Array<{ key: string; value: string }>;
      };
    };

    expect(body.sessionRequestData.clientPlatformName).toBe("windows");
    expect(body.sessionRequestData.userAge).toBe(16);
    expect(body.sessionRequestData.metaData).toContainEqual({
      key: "GSStreamerType",
      value: "WebRTC",
    });
  });
});
