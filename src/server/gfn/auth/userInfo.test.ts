import { describe, expect, it } from "vitest";

import { extractNvidiaUserAge } from "./userInfo";

describe("NVIDIA age claim parsing", () => {
  const referenceDate = new Date("2026-12-19T12:00:00.000Z");

  it("uses a numeric age claim from NVIDIA UserInfo", () => {
    expect(extractNvidiaUserAge({ age: 16 }, referenceDate)).toBe(16);
    expect(extractNvidiaUserAge({ age: "17" }, referenceDate)).toBe(17);
  });

  it("accepts alternate numeric claim names without inventing a default", () => {
    expect(extractNvidiaUserAge({ userAge: 15 }, referenceDate)).toBe(15);
    expect(extractNvidiaUserAge({ user_age: "14" }, referenceDate)).toBe(14);
    expect(extractNvidiaUserAge({ email: "player@example.test" }, referenceDate)).toBeUndefined();
  });

  it("derives age from a full ISO birthdate when NVIDIA does not return an integer age", () => {
    expect(extractNvidiaUserAge({ birthdate: "2010-12-20" }, referenceDate)).toBe(15);
    expect(extractNvidiaUserAge({ birthdate: "2010-12-19" }, referenceDate)).toBe(16);
  });

  it("rejects malformed, future, fractional, and out-of-range age data", () => {
    expect(extractNvidiaUserAge({ age: 16.5 }, referenceDate)).toBeUndefined();
    expect(extractNvidiaUserAge({ age: 150 }, referenceDate)).toBeUndefined();
    expect(extractNvidiaUserAge({ birthdate: "2030-01-01" }, referenceDate)).toBeUndefined();
    expect(extractNvidiaUserAge({ birthdate: "2010-02-31" }, referenceDate)).toBeUndefined();
  });
});
