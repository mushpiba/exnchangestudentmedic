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

/** 하루 영업시간 [여는 시각, 닫는 시각] "HH:MM". 없으면 그날 쉼. */
type Hours = { weekday?: [string, string]; sat?: [string, string]; sun?: [string, string] };

/**
 * 예시 데이터(2026-12-06). 화면을 설계하려고 넣은 값이며 실제로 확인한 것이 아니다.
 * 응대 언어·NARU 검수·영업시간 모두 가짜다. 화면에는 항상 '예시' 표시가 붙는다.
 * 실제 확인 값은 위의 CONFIRMED_LANGUAGES와 NARU_CHECKED에 넣고, 여기서는 지운다.
 */
const EXAMPLES: Record<string, { languages: Locale[]; checked: boolean; hours: Hours }> = {
  "hira-cee3ca833cbe858da6fa": { languages: ["en-US", "zh-CN"], checked: true, hours: { weekday: ["09:00", "22:00"], sat: ["09:00", "18:00"], sun: ["10:00", "18:00"] } },
  "hira-1e6feb28213a9d9fd701": { languages: ["en-US", "uz", "ru-RU"], checked: true, hours: { weekday: ["09:00", "21:00"], sat: ["09:00", "15:00"] } },
  n7304684509: { languages: ["vi-VN", "en-US"], checked: true, hours: { weekday: ["08:30", "23:00"], sat: ["09:00", "23:00"], sun: ["09:00", "23:00"] } },
  "hira-6d3163c60b27e35ee9b8": { languages: ["en-US"], checked: false, hours: { weekday: ["09:00", "19:00"], sat: ["09:00", "14:00"] } },
  "hira-4bbaaeec882bbf562dec": { languages: ["en-US", "mn-MN"], checked: false, hours: { weekday: ["09:00", "18:30"], sat: ["09:00", "13:00"] } },
  "hira-980ee0263080c1205c6a": { languages: ["zh-CN"], checked: true, hours: { weekday: ["10:00", "20:00"], sat: ["10:00", "16:00"] } },
  w472324192: { languages: ["en-US", "ru-RU", "kk"], checked: true, hours: { weekday: ["08:30", "17:30"], sat: ["08:30", "12:30"] } },
  n368759148: { languages: ["en-US"], checked: false, hours: { weekday: ["09:00", "18:00"] } },
};

export const exampleAt = (id: string) => EXAMPLES[id];
export const EXAMPLE_IDS = Object.keys(EXAMPLES);

/** 서울 시각 기준으로 지금 열려 있으면 닫는 시각을, 아니면 undefined. */
export function openUntil(hours: Hours, now = new Date()): string | undefined {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = get("weekday");
  const today = day === "Sat" ? hours.sat : day === "Sun" ? hours.sun : hours.weekday;
  const time = get("hour") + ":" + get("minute");
  return today && today[0] <= time && time < today[1] ? today[1] : undefined;
}
