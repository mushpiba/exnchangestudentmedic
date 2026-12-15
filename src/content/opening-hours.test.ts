import { describe, expect, it } from "vitest";
import { schedule, timeLabel, type Hours } from "./opening-hours";
import { clinicFee } from "./costs";

const sample: Hours = { 3: [[540, 720], [780, 1110]], 5: [[540, 1080]], 0: [[1320, 1500]] };
const at = (stamp: string, hours: Hours | undefined = sample) => schedule(hours, Date.parse(stamp + "+09:00"), false);

describe("published Korean opening hours", () => {
  it("respects lunch, exclusive closing and late opening", () => {
    expect(at("2026-12-16T09:00").until).toBe("12:00");
    expect(at("2026-12-16T12:00").now).toBe(false);
    expect(at("2026-12-16T13:00").until).toBe("18:30");
    expect(at("2026-12-16T18:30").now).toBe(false);
    expect(at("2026-12-16T10:00").evening).toBe(true);
    expect(at("2026-12-18T10:00").evening).toBe(false);
  });
  it("does not substitute weekday or Sunday hours for a holiday", () => {
    expect(at("2026-12-25T10:00")).toMatchObject({ now: false, sunday: true, holiday: false });
    expect(at("2026-12-25T10:00", { 7: [[540, 630]] })).toMatchObject({ now: true, sunday: false, holiday: true });
    expect(at("2027-02-09T10:00", { 2: [[540, 630]] }).now).toBe(false);
    expect(at("2028-01-01T10:00", { 6: [[540, 630]] }).now).toBe(false);
  });
  it("honours overnight hours, closures and missing data", () => {
    expect(timeLabel(1500)).toBe("01:00");
    expect(at("2026-12-14T00:59").until).toBe("01:00");
    expect(at("2026-12-14T01:00").now).toBe(false);
    expect(schedule(undefined, Date.now(), false).now).toBe(false);
    expect(schedule(sample, Date.parse("2026-12-16T01:00Z"), true)).toMatchObject({ now: false, evening: false });
  });
});
it("only counts the consultation fee and rounds the patient share down to hundreds of won", () => {
  expect(clinicFee("first")).toEqual({ total: 18840, mine: 5600, insurance: 13240 });
  expect(clinicFee("again")).toEqual({ total: 13370, mine: 4000, insurance: 9370 });
});
