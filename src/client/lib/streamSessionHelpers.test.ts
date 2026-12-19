import { describe, expect, it } from "vitest";
import {
  RECOVERABLE_STREAM_STATUSES,
  getStreamStartupStallPhase,
  isExpectedNativeSessionClose,
  shouldTreatSignalingCloseAsCompleted,
} from "./streamSessionHelpers";

describe("signaling startup recovery", () => {
  it("allows recovery while the game is connecting", () => {
    expect(RECOVERABLE_STREAM_STATUSES).toContain("connecting");
    expect(RECOVERABLE_STREAM_STATUSES).toContain("streaming");
  });

  it("does not mistake a generic socket close during startup for a completed game", () => {
    expect(isExpectedNativeSessionClose("socket closed")).toBe(false);
    expect(shouldTreatSignalingCloseAsCompleted("connecting", "socket closed")).toBe(false);
  });

  it("only treats an explicit peer shutdown as a completed streaming session", () => {
    expect(shouldTreatSignalingCloseAsCompleted("streaming", "peerRemoved")).toBe(true);
    expect(shouldTreatSignalingCloseAsCompleted("connecting", "peerRemoved")).toBe(false);
  });
  it("only starts the first-frame watchdog after SDP negotiation succeeds", () => {
    expect(getStreamStartupStallPhase("idle", false)).toBeNull();
    expect(getStreamStartupStallPhase("queue", false)).toBeNull();
    expect(getStreamStartupStallPhase("connecting", false)).toBe("offer");
    expect(getStreamStartupStallPhase("streaming", false)).toBe("first-frame");
    expect(getStreamStartupStallPhase("streaming", true)).toBeNull();
  });
});
