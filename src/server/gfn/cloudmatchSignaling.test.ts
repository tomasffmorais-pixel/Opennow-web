import { describe, expect, it } from "vitest";

import type { CloudMatchResponse } from "./types";
import { getWebRtcAllocationError, resolveSignaling } from "./cloudmatchSignaling";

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
