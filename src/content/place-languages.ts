// 예시 데이터입니다. SAMPLE DATA — NOT SURVEYED.
//
// Which languages a clinic or pharmacy can actually handle has to be asked, by phone or in person, and
// written down with the date it was asked. None of that has happened yet. The entries below were made up
// to build and test the screen, and `SURVEYED` is false so every screen that shows them says so out loud.
// When the real survey is done: replace this table with the answers, set SURVEYED to true, and put the
// date in SURVEYED_AT. Until then nothing here is a fact about any of these places.
import type { Locale } from "../i18n/locales";

export const SURVEYED = false;
export const SURVEYED_AT = "";

/** OSM place id (src/content/osm-places.json) → languages the staff can serve a patient in. */
export const PLACE_LANGUAGES: Record<string, Locale[]> = {
  n368757002: ["en-US"],
  n368759148: ["en-US", "zh-CN"],
  n4655134788: ["en-US", "ru-RU", "uz"],
  n4633834542: ["en-US"],
  n368757748: ["en-US", "zh-CN"],
  n368757062: ["en-US", "vi-VN"],
  w410767647: ["en-US", "zh-CN", "ru-RU", "mn-MN"],
  n4432273859: ["en-US", "ru-RU"],
  n368758059: ["en-US", "zh-CN"],
  n12466313599: ["en-US", "zh-CN", "vi-VN"],
  n4741732568: ["en-US"],
  n7304684509: ["en-US", "ru-RU"],
  w469635165: ["zh-CN"],
  n13272271932: ["en-US", "uz"],
  n368756965: ["zh-CN"],
};

/** Every language that appears above, in the order the language picker uses. */
export const PLACE_LANGUAGE_CODES: Locale[] = ["en-US", "zh-CN", "ru-RU", "uz", "vi-VN", "mn-MN"];

export const languagesAt = (id: string): Locale[] => PLACE_LANGUAGES[id] ?? [];

// NARU 검수(왕관 표시). NARU가 직접 가서 그 기관 직원이 NARU로 외국어 환자를 응대할 줄 아는지 확인한 곳이다.
// 유료 여부와 상관없이 확인한 곳이면 붙이고, 표시가 있다고 목록 순서가 바뀌지 않는다(결정 34). 아래도 예시 데이터다 —
// 아직 확인하러 간 곳은 없다. 실제로 확인하면 이 표를 그 결과(기관 id → 확인한 날)로 바꾸고 CHECKED_IS_SAMPLE을 false로.
export const CHECKED_IS_SAMPLE = true;

/** OSM place id → NARU가 가서 확인한 날(YYYY-MM-DD). */
export const NARU_CHECKED: Record<string, string> = {
  n368757748: "2026-11-30",
  n368759148: "2026-11-30",
  n368758059: "2026-11-30",
};

export const checkedAt = (id: string): string => NARU_CHECKED[id] ?? "";
