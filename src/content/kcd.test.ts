import { describe, expect, it } from "vitest";
import { KCD_COMMON, findKcd } from "./kcd";

describe("common diagnoses for English certificates", () => {
  it("lists each code once, with Korean and English names", () => {
    expect(new Set(KCD_COMMON.map((k) => k.code)).size).toBe(KCD_COMMON.length);
    for (const k of KCD_COMMON) {
      expect(k.code).toMatch(/^[A-Z]\d{2}(\.\d)?$/);
      expect(k.ko.trim()).not.toBe("");
      expect(k.en).toMatch(/^[ -~]+$/);
    }
  });

  it("finds by code, Korean or English", () => {
    expect(findKcd("J06")[0].code).toBe("J06.9");
    expect(findKcd("위염").map((k) => k.code)).toContain("K29.7");
    expect(findKcd("gastritis").map((k) => k.code)).toContain("K29.7");
  });
});
