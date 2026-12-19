import { describe, expect, it } from "vitest";
import {
  buildGfnPeerInfoPacket,
  buildGfnSignInUrl,
  GFN_SIGNALING_USER_AGENT,
  GFN_SIGNALING_VERSION,
} from "./signaling";

describe("GFN Web signaling protocol", () => {
  it("uses the v2 sign-in URL from the official browser client", () => {
    expect(
      buildGfnSignInUrl(
        "gfn.example.test:443",
        "seat-one",
        "wss://gfn.example.test/nvst/?old=ignored",
        "peer-local",
      ),
    ).toBe(
      "wss://gfn.example.test/nvst/sign_in?peer_id=peer-local&version=2&peer_role=1&pairing_id=seat-one",
    );
    expect(GFN_SIGNALING_VERSION).toBe("2");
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
      "wss://gfn.example.test/nvst/sign_in?peer_id=peer-local&version=2&peer_role=1&pairing_id=seat-one",
    );
  });

  it("matches the official browser peer_info payload exactly", () => {
    expect(buildGfnPeerInfoPacket(1, 0, "peer-local")).toEqual({
      ackid: 1,
      peer_info: {
        browser: "Chrome",
        browserVersion: "131",
        connected: true,
        id: 0,
        name: "peer-local",
        peerRole: 0,
        resolution: "1920x1080",
        version: 2,
      },
    });
    expect(GFN_SIGNALING_USER_AGENT).toContain("Chrome/");
  });
});
