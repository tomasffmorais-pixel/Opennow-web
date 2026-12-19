import { describe, expect, it } from "vitest";
import {
  buildGfnPeerInfoPacket,
  buildGfnSignInUrl,
  GFN_SIGNALING_USER_AGENT,
  GFN_SIGNALING_VERSION,
} from "./signaling";

describe("GFN WebRTC signaling protocol v3", () => {
  it("uses the current v3.0 sign-in URL and removes stale query parameters", () => {
    expect(
      buildGfnSignInUrl(
        "gfn.example.test:443",
        "seat-one",
        "wss://gfn.example.test/nvst/?old=ignored",
        "peer-local",
      ),
    ).toBe(
      "wss://gfn.example.test/nvst/sign_in?peer_id=peer-local&version=3.0&peer_role=1&pairing_id=seat-one",
    );
    expect(GFN_SIGNALING_VERSION).toBe("3.0");
  });

  it("does not append a second sign_in path segment", () => {
    expect(
      buildGfnSignInUrl(
        "gfn.example.test:443",
        "seat-one",
        "wss://gfn.example.test/nvst/sign_in?old=ignored",
        "peer-local",
      ),
    ).toBe(
      "wss://gfn.example.test/nvst/sign_in?peer_id=peer-local&version=3.0&peer_role=1&pairing_id=seat-one",
    );
  });

  it("matches the NVIDIA v3 peer_info wire contract exactly", () => {
    expect(buildGfnPeerInfoPacket(1, 0, "peer-local")).toEqual({
      ackid: 1,
      peer_info: {
        browser: "Chrome",
        browserVersion: "131.0.0.0",
        connected: true,
        id: 0,
        name: "peer-local",
        peer_role: 1,
        resolution: "1920x1080",
        version: 3,
        signalingVersion: "3.0",
      },
    });
    expect(GFN_SIGNALING_USER_AGENT).toContain("Chrome/131.0.0.0");
  });
});
