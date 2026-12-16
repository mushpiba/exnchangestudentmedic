import { describe, expect, it } from "vitest";
import { localeCodes } from "../i18n/locales";
import { groupPins } from "../lib/groupPins";
import { loadIntake, makeText } from "./text";
import { answer, plan, setMain, type Bank } from "./engine";
import { loadBank } from "./text";
import { cardLines, emptyCard, reducer } from "../state/card";

it("drops an earlier pad answer only after an explicit not-applicable response", async () => {
  const real = await loadBank();
  const bank: Bank = { ...real, symptoms: { ...real.symptoms,
    SGI008: { ...real.symptoms.SGI008, flags: ["NF_LMP", "QSBZFC_151"] },
  } };
  const flow = answer(bank, setMain(bank, "SGI008", ""), "QSBZFC_151", { kind: "no" });
  expect(flow.answers.QSBZFC_151).toBeDefined();
  const declined = answer(bank, flow, "NF_LMP", { kind: "no" });
  expect(declined.answers.QSBZFC_151).toBeUndefined();
  expect(plan(bank, declined).steps.some((s) => s.qid === "QSBZFC_151")).toBe(false);
  expect(answer(bank, flow, "NF_LMP", { kind: "unknown" }).answers.QSBZFC_151).toBeDefined();
});

it("does not show an unknown history next to a specified current medication", () => {
  const initial = emptyCard();
  initial.flowLines.push({ label: "card.past", labelIt: "ui.card.drug", values: [{ key: "common.unknown" }] });
  const next = reducer(initial, { type: "addMed", med: { id: "a", name: "A", ingredients: ["ibuprofen"] } });
  expect(cardLines(next).some((l) => l.labelIt === "ui.card.drug")).toBe(false);
  expect(cardLines(next).some((l) => l.label === "card.meds")).toBe(true);
  expect(reducer(next, { type: "removeMed", id: "a" }).flow.answers.G_MEDS).toBeUndefined();
});

describe("examples offered in the symptom search field", () => {
  for (const locale of localeCodes) it(locale, async () => {
    const data = await loadIntake(locale);
    const { it, search } = makeText(data, locale);
    const hints = it("ui.search").split(/[:：]|e\.g\. /).at(-1)!.replace(/[)）]/g, "").split(/[,、،]/);
    const { fever, cough, stomachache } = data.bank.naru;
    expect(hints.map((hint) => search(hint.trim())[0])).toEqual([fever, cough, stomachache]);
    expect(hints.map((hint) => search(hint.replace(/\s/g, ""))[0])).toEqual([fever, cough, stomachache]);
  });
});

it("keeps every clinic at a shared entrance and a separate pin across the street", () => {
  const pins = [0, 0, 0.0001, 0.001].map((n, id) => ({ id, lat: 37 + n, lng: 126 }));
  expect(groupPins(pins, .035)).toEqual([pins.slice(0, 3), pins.slice(3)]);
  expect(groupPins(pins, 0)).toHaveLength(4);
});
