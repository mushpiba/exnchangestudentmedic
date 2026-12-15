import { describe, expect, it } from "vitest";
import { OFFICIAL } from "./facilities";
import hira from "./hira-places.json";
import { departmentLabel, hospitalDepartments } from "./hospital-departments";

describe("hospital department filters", () => {
  it("can open each listed Incheon hospital in the local directory", () => {
    for (const facility of OFFICIAL) {
      expect(hira.places.some((p) => p.id === facility.placeId && p.hours)).toBe(true);
    }
  });

  it("labels every published department and groups related dental departments once", () => {
    for (const place of hira.places) {
      for (const code of place.departments ?? []) expect(departmentLabel(code)).toBeTruthy();
    }
    expect(hospitalDepartments(["05", "49", "52", "80", "86"])).toEqual(["dept.JOS", "dept.JDT", "dept.JKM"]);
    expect(hospitalDepartments()).toEqual([]);
  });
});
