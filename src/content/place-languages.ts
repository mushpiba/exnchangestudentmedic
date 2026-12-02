import { LOCALES, type Locale } from "../i18n/locales";

/** OSM 기관 ID → 전화 또는 방문으로 확인한 응대 언어와 확인일(YYYY-MM-DD). */
const CONFIRMED_LANGUAGES: Record<string, { languages: Locale[]; date: string }> = {};

export const languagesAt = (id: string): Locale[] => {
  const entry = CONFIRMED_LANGUAGES[id];
  return entry?.date ? entry.languages : [];
};

const confirmedCodes = new Set(Object.keys(CONFIRMED_LANGUAGES).flatMap(languagesAt));
export const PLACE_LANGUAGE_CODES = LOCALES.map((locale) => locale.code).filter((code) => confirmedCodes.has(code));

/** OSM 기관 ID → NARU 사용 응대를 현장에서 확인한 날(YYYY-MM-DD). */
const NARU_CHECKED: Record<string, string> = {};

export const checkedAt = (id: string): string | undefined => NARU_CHECKED[id];
