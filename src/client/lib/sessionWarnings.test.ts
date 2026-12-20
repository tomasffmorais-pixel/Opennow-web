import { describe, expect, it } from "vitest";

import {
  OPENNOW_MAX_SESSION_SECONDS,
  getGeForceNowSessionLimitSecondsForTier,
  getSessionLimitSecondsForTier,
} from "./sessionWarnings";

describe("GeForce NOW and OpenNOW session limits", () => {
  it("recognizes the GeForce NOW per-session limits", () => {
    expect(getGeForceNowSessionLimitSecondsForTier("FREE")).toBe(60 * 60);
    expect(getGeForceNowSessionLimitSecondsForTier("PERFORMANCE")).toBe(6 * 60 * 60);
    expect(getGeForceNowSessionLimitSecondsForTier("PRIORITY")).toBe(6 * 60 * 60);
    expect(getGeForceNowSessionLimitSecondsForTier("ULTIMATE")).toBe(8 * 60 * 60);
  });

  it("keeps Free sessions at NVIDIA's one-hour limit and caps other plans at two hours", () => {
    expect(getSessionLimitSecondsForTier("FREE")).toBe(60 * 60);
    for (const tier of ["PERFORMANCE", "PRIORITY", "ULTIMATE", "UNKNOWN", null]) {
      expect(getSessionLimitSecondsForTier(tier)).toBe(OPENNOW_MAX_SESSION_SECONDS);
      expect(getSessionLimitSecondsForTier(tier)).toBe(2 * 60 * 60);
    }
  });
});
