import { describe, expect, it } from "vitest";

import type { CloudMatchResponse } from "./types";
import { getWebRtcAllocationError, resolveSignaling, streamingServerIp } from "./cloudmatchSignaling";

function response(
  status: number,
  connectionInfo: NonNullable<CloudMatchResponse["session"]["connectionInfo"]>,
): CloudMatchResponse {
  return {
    requestStatus: { statusCode: 1 },
    session: {
      sessionId: "fixture-session",
      status,
      connectionInfo,
    },
  };
}

describe("CloudMatch WebRTC allocation", () => {
  it("rejects a ready classic RTSPS allocation instead of creating a fake WSS endpoint", () => {
    const payload = response(2, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 6,
        ip: "streamer.example.test",
        port: 322,
        resourcePath: "rtsps://streamer.example.test:322",
      },
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 6,
        ip: "streamer.example.test",
        port: 48322,
        resourcePath: "rtsps://streamer.example.test:48322",
      },
    ]);

    expect(getWebRtcAllocationError(payload)).toContain("BROWSER/WEBRTC");
    expect(() => resolveSignaling(payload)).toThrow(/classic RTSPS streamer/i);
  });

  it("accepts a ready WebRTC allocation on the NVST signaling endpoint", () => {
    const payload = response(2, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 5,
        ip: "streamer.example.test",
        port: 443,
        resourcePath: "/nvst/",
      },
    ]);

    expect(getWebRtcAllocationError(payload)).toBeNull();
    expect(resolveSignaling(payload)).toMatchObject({
      serverIp: "streamer.example.test",
      signalingServer: "streamer.example.test:443",
      signalingUrl: "wss://streamer.example.test:443/nvst/",
      rtspsEndpoints: [],
    });
  });

  it("uses only the WebRTC usage-14 connection when classic and WebRTC entries coexist", () => {
    const payload = response(2, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 6,
        ip: "classic.example.test",
        port: 322,
        resourcePath: "rtsps://classic.example.test:322",
      },
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 5,
        ip: "browser.example.test",
        port: 443,
        resourcePath: " /nvst/ ",
      },
      {
        usage: 2,
        protocol: 1,
        appLevelProtocol: 5,
        ip: "media.example.test",
        port: 443,
        resourcePath: "wss://wrong.example.test/nvst/",
      },
    ]);

    expect(resolveSignaling(payload)).toMatchObject({
      serverIp: "browser.example.test",
      signalingServer: "browser.example.test:443",
      signalingUrl: "wss://browser.example.test:443/nvst/",
    });
  });

  it("trims resourcePath before recognizing a WSS WebRTC connection", () => {
    const payload = response(2, [
      {
        usage: 14,
        protocol: 1,
        ip: "browser.example.test",
        port: 443,
        resourcePath: "  wss://browser.example.test/nvst/  ",
      },
    ]);

    expect(getWebRtcAllocationError(payload)).toBeNull();
    expect(resolveSignaling(payload).signalingUrl).toBe("wss://browser.example.test/nvst/");
  });

  it("does not use a queued placeholder hostname as a signaling host", () => {
    const payload = response(1, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 5,
        ip: ".cloudmatchbeta.nvidiagrid.net",
        port: 443,
        resourcePath: "/nvst/",
      },
    ]);
    payload.session.sessionControlInfo = { ip: "control.example.test" };

    expect(resolveSignaling(payload)).toMatchObject({
      serverIp: "control.example.test",
      signalingServer: "",
      signalingUrl: "",
    });
  });

  it("rejects a ready session that has no usage-14 WebRTC endpoint", () => {
    const payload = response(2, [
      {
        usage: 2,
        protocol: 1,
        appLevelProtocol: 5,
        ip: "media.example.test",
        port: 443,
        resourcePath: "wss://media.example.test/nvst/",
      },
    ]);

    expect(getWebRtcAllocationError(payload)).toContain("usage 14");
    expect(() => resolveSignaling(payload)).toThrow(/did not return a WebRTC signaling endpoint/i);
  });

  it("uses the WebRTC host for direct polling when classic appears first", () => {
    const payload = response(2, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 6,
        ip: "classic.example.test",
        port: 48322,
        resourcePath: "rtsps://classic.example.test:48322",
      },
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 5,
        ip: "browser.example.test",
        port: 443,
        resourcePath: "/nvst/",
      },
    ]);

    expect(streamingServerIp(payload)).toBe("browser.example.test");
  });

  it("uses session control IP, not the queued placeholder, before WebRTC is assigned", () => {
    const payload = response(1, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 5,
        ip: ".cloudmatchbeta.nvidiagrid.net",
        port: 443,
        resourcePath: "/nvst/",
      },
    ]);
    payload.session.sessionControlInfo = { ip: "control.example.test" };

    expect(streamingServerIp(payload)).toBe("control.example.test");
  });

  it("does not mistake a padded RTSPS resource path for a WebRTC endpoint", () => {
    const payload = response(2, [
      {
        usage: 14,
        protocol: 1,
        ip: "classic.example.test",
        port: 48322,
        resourcePath: "  rtsps://classic.example.test:48322  ",
      },
    ]);

    expect(getWebRtcAllocationError(payload)).toContain("classic RTSPS streamer");
    expect(() => resolveSignaling(payload)).toThrow(/classic RTSPS streamer/i);
  });

  it("does not reject an incomplete queue/setup response", () => {
    const payload = response(1, [
      {
        usage: 14,
        protocol: 1,
        appLevelProtocol: 6,
        ip: "queue.example.test",
        port: 322,
        resourcePath: "rtsps://queue.example.test:322",
      },
    ]);

    expect(getWebRtcAllocationError(payload)).toBeNull();
  });
});
