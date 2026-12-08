import { LOCALES, type Locale } from "../i18n/locales";

// Facility ID from the HIRA or OSM directory. Language confirmation and a NARU
// visit are independent: a known language alone must never award a crown.
type Verification = { languages?: Locale[]; languageDate?: string; visitDate?: string };
const VERIFIED: Record<string, Verification> = {};

// Design fixtures, keyed by the same facility ID used for real checks.
const EXAMPLES: Record<string, { languages: Locale[]; checked: boolean }> = {
  "hira-cee3ca833cbe858da6fa": { languages: ["en-US", "zh-CN"], checked: true },
  "hira-1e6feb28213a9d9fd701": { languages: ["en-US", "uz", "ru-RU"], checked: true },
  n7304684509: { languages: ["vi-VN", "en-US"], checked: true },
  "hira-6d3163c60b27e35ee9b8": { languages: ["en-US"], checked: false },
  "hira-4bbaaeec882bbf562dec": { languages: ["en-US", "mn-MN"], checked: false },
  "hira-980ee0263080c1205c6a": { languages: ["zh-CN"], checked: true },
  w472324192: { languages: ["en-US", "ru-RU", "kk"], checked: true },
  n368759148: { languages: ["en-US"], checked: false },
};

export const EXAMPLE_IDS = Object.keys(EXAMPLES);

export function placeMetadata(id: string, examples = false) {
  const record = VERIFIED[id];
  const sample = examples ? EXAMPLES[id] : undefined;
  const languageExample = !!sample && !record?.languageDate;
  const checkedExample = !!sample?.checked && !record?.visitDate;
  const languages = record?.languageDate ? record.languages ?? [] : sample?.languages ?? [];
  return { languages, date: record?.visitDate, checked: !!record?.visitDate || checkedExample, languageExample, checkedExample };
}

export function languageCodes(examples = false) {
  const ids = examples ? [...Object.keys(VERIFIED), ...EXAMPLE_IDS] : Object.keys(VERIFIED);
  const codes = new Set(ids.flatMap((id) => placeMetadata(id, examples).languages));
  return LOCALES.map((locale) => locale.code).filter((code) => codes.has(code));
}
