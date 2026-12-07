import { describe, expect, it, vi } from "vitest";

describe("navigation motion", () => {
  it("reverses the first forward navigation when returning to its starting screen", async () => {
    vi.resetModules();
    const { navDirection } = await import("./motion");
    expect(navDirection(["home"], ["meds", "home"])).toBe("fwd");
    expect(navDirection(["meds", "home"], ["home"])).toBe("back");
  });
  it("reverses a sibling-page visit when browser Back returns to the previous page", async () => {
    vi.resetModules();
    const { navDirection } = await import("./motion");
    expect(navDirection(["meds", "home"], ["card", "view"])).toBe("fwd");
    expect(navDirection(["card", "view"], ["meds", "home"])).toBe("back");
  });
  it("keeps tab motion consistent with visual tab order", async () => {
    vi.resetModules();
    const { navDirection } = await import("./motion");
    expect(navDirection(["home"], ["places"])).toBe("right");
    expect(navDirection(["places"], ["home"])).toBe("left");
  });
});
