import { expect, it } from "vitest";
import hira from "./hira-places.json";
import osm from "./osm-places.json";
import { EXAMPLE_IDS, languageCodes, placeMetadata } from "./place-languages";

it("keeps review fixtures linked to directory records through snapshot updates", () => {
  const ids = new Set([...hira.places, ...osm.places].map((p) => p.id));
  for (const id of EXAMPLE_IDS) expect(ids.has(id), id).toBe(true);
});

it("uses the same preview languages for badges and filters without marking them as verified", () => {
  const id = "hira-1e6feb28213a9d9fd701";
  expect(placeMetadata(id)).toMatchObject({ checked: false, languages: [] });
  const sample = placeMetadata(id, true);
  expect(sample).toMatchObject({ checkedExample: true, languageExample: true, date: undefined });
  for (const language of sample.languages) expect(languageCodes(true)).toContain(language);
  expect(placeMetadata("hira-6d3163c60b27e35ee9b8", true).checked).toBe(false);
});

it("replaces sample language badges and filters with reviewed languages without awarding a visit crown", () => {
  const place = EXAMPLE_IDS[0];
  const reviewed = { [place]: ["ne-NP" as const] };
  expect(placeMetadata(place, true, reviewed)).toMatchObject({ languages: ["ne-NP"], languageExample: false });
  expect(placeMetadata(place, false, reviewed).checked).toBe(false);
  expect(languageCodes(false, reviewed)).toEqual(["ne-NP"]);
});
