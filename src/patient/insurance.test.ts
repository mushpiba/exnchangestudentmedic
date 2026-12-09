import { describe, expect, it } from "vitest";
import { readCoverage, readPlanDetails, toggleCoverage } from "./insurance";

describe("optional insurance profile", () => {
  it("keeps optional details only for selected plans", () => {
    expect(readPlanDetails(["school"], undefined)).toEqual({});
    expect(readPlanDetails(["school", "private"], { private: { provider: "", name: "   " } })).toEqual({});
    expect(readPlanDetails(["school"], {
      school: { provider: "hyundai", name: " Group A " }, private: { provider: "db", name: "B" },
    })).toEqual({ school: { provider: "hyundai", name: "Group A" } });
  });

  it("reads older profiles as unset and ignores unknown keys", () => {
    expect(readCoverage(undefined)).toEqual([]);
    expect(readCoverage("nhis")).toEqual([]);
    expect(readCoverage(["private", null, "private", "invalid", "nhis"])).toEqual(["nhis", "private"]);
  });

  it("supports overlapping policies, exclusive answers and clearing a choice", () => {
    expect(toggleCoverage(["unknown"], "school")).toEqual(["school"]);
    expect(toggleCoverage(["school"], "nhis")).toEqual(["nhis", "school"]);
    expect(toggleCoverage(["nhis", "private"], "none")).toEqual(["none"]);
    expect(toggleCoverage(["none"], "none")).toEqual([]);
  });
});
