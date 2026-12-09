import { describe, expect, it } from "vitest";
import hira from "./hira-places.json";
import { departmentLabel, hospitalDepartments } from "./hospital-departments";

describe("hospital department filters", () => {
  it("labels every published department and groups related dental departments once", () => {
    for (const place of hira.places.filter((p) => p.kind === "hospital")) {
      for (const code of place.departments ?? []) expect(departmentLabel(code)).toBeTruthy();
    }
    expect(hospitalDepartments(["05", "49", "52", "80", "86"])).toEqual(["dept.JOS", "dept.JDT", "dept.JKM"]);
    expect(hospitalDepartments()).toEqual([]);
  });
});
