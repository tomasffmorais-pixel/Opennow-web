import { describe, expect, it } from "vitest";

import {
  buildGfnCloudMatchClaimHeaders,
  buildGfnCloudMatchHeaders,
  GFN_BROWSER_CLIENT_VERSION,
  GFN_BROWSER_USER_AGENT,
  GFN_PLAY_ORIGIN,
  GFN_PLAY_REFERER,
} from "./clientHeaders";

describe("GFN browser CloudMatch identity", () => {
  it("requests a WebRTC browser streamer with the current browser headers", () => {
    const headers = buildGfnCloudMatchHeaders({
      token: "fixture-token",
      clientId: "fixture-client",
      deviceId: "fixture-device",
    });

    expect(headers).toMatchObject({
      Authorization: "GFNJWT fixture-token",
      "Content-Type": "application/json",
      "User-Agent": GFN_BROWSER_USER_AGENT,
      "nv-browser-type": "CHROME",
      "nv-client-id": "fixture-client",
      "nv-client-streamer": "WEBRTC",
      "nv-client-type": "BROWSER",
      "nv-client-version": GFN_BROWSER_CLIENT_VERSION,
      "nv-device-make": "UNKNOWN",
      "nv-device-model": "UNKNOWN",
      "nv-device-os": "WINDOWS",
      "nv-device-type": "DESKTOP",
      "x-device-id": "fixture-device",
      Origin: GFN_PLAY_ORIGIN,
      Referer: GFN_PLAY_REFERER,
    });
    expect(GFN_BROWSER_CLIENT_VERSION).toBe("2.0.89.154");
  });

  it("omits Origin and Referer for CloudMatch polling requests", () => {
    const headers = buildGfnCloudMatchHeaders({
      token: "fixture-token",
      clientId: "fixture-client",
      deviceId: "fixture-device",
      includeOrigin: false,
    });

    expect(headers["nv-client-type"]).toBe("BROWSER");
    expect(headers["nv-client-streamer"]).toBe("WEBRTC");
    expect(headers.Origin).toBeUndefined();
    expect(headers.Referer).toBeUndefined();
  });

  it("uses the same browser identity for claim/resume requests", () => {
    const headers = buildGfnCloudMatchClaimHeaders({
      token: "fixture-token",
      clientId: "fixture-client",
      deviceId: "fixture-device",
    });

    expect(headers["nv-client-type"]).toBe("BROWSER");
    expect(headers["nv-client-streamer"]).toBe("WEBRTC");
    expect(headers["nv-client-version"]).toBe("2.0.89.154");
    expect(headers.Origin).toBe(GFN_PLAY_ORIGIN);
    expect(headers.Referer).toBe(GFN_PLAY_REFERER);
  });
});
