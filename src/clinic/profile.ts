// 의원 설정의 이 기기 사본. 원본은 의원 계정이고, 로그인해 있는 동안 account.ts가 서로 맞춘다(교육한 직원 이름만 기기에).
// 의원에 관한 정보이지 환자 정보가 아니다. 환자의 이름·답·서명은 여기에 넣지 않는다.
import { useSyncExternalStore } from "react";
import type { Locale } from "../i18n/locales";
import type { OwnLine } from "../content/desk";
import { TEST_CLINIC } from "../lib/testMode";

export type ClinicProfile = {
  name: string;
  nameEn: string;
  address: string;
  addressEn: string;
  phone: string;
  hours: string;
  depts: string[];
  /** 직원이 말로 응대할 수 있는 언어. 한국어는 넣지 않는다. */
  speaks: Locale[];
  /** 전화 통역(bbb)을 쓰기로 했는지. */
  phoneInterp: boolean;
  /** 마지막으로 만든 접수 질문지. 인쇄물(표식 키트)과 월간 리포트가 이것을 쓴다. */
  sheet: { picked: number[]; own: OwnLine[] } | null;
  setupAt: string;
  sheetAt: string;
  kitAt: string;
  /** 10분 교육을 마친 직원. 이름은 직원이 적고 싶은 만큼만(이니셜이어도 된다). 계정에 올리지 않는다. */
  trained: { name: string; at: string }[];
  /** 받을 수 있는 상태 점검에서 '했어요'를 누른 항목. */
  ready: string[];
  /** 이 사본이 어느 의원 계정 것인지(QR 코드). 다른 의원이 쓰던 기기에서 로그인하면 계정 것으로 바꾼다. */
  owner: string;
  /** 임시 휴진 기간(YYYY-MM-DD, 한국 날짜). 비어 있으면 휴진 아님. 계정에 올라가 환자 지도에 보인다(clinic_v3.sql). */
  closedFrom: string;
  closedUntil: string;
};

export const DEPTS = [
  "내과",
  "가정의학과",
  "소아청소년과",
  "이비인후과",
  "피부과",
  "정형외과",
  "산부인과",
  "안과",
  "비뇨의학과",
  "치과",
  "한의원",
  "기타",
] as const;

/** 테스트 계정의 기기 사본. 진짜 의원 설정과 섞이지 않게 따로 둔다. */
export const CLINIC_TEST_KEY = "naru-clinic-test";
const KEY = TEST_CLINIC ? CLINIC_TEST_KEY : "naru-clinic";

export const EMPTY_CLINIC: ClinicProfile = {
  name: "",
  nameEn: "",
  address: "",
  addressEn: "",
  phone: "",
  hours: "",
  depts: [],
  speaks: [],
  phoneInterp: true,
  sheet: null,
  setupAt: "",
  sheetAt: "",
  kitAt: "",
  trained: [],
  ready: [],
  owner: "",
  closedFrom: "",
  closedUntil: "",
};

let cache: ClinicProfile | null = null;
const listeners = new Set<() => void>();

function read(): ClinicProfile {
  if (cache) return cache;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    cache = { ...EMPTY_CLINIC, ...(saved && typeof saved === "object" ? saved : {}) };
  } catch {
    cache = { ...EMPTY_CLINIC };
  }
  return cache!;
}

export function saveClinic(patch: Partial<ClinicProfile>) {
  cache = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* 사생활 보호 모드: 이 탭에서만 기억한다 */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useClinic() {
  return useSyncExternalStore(subscribe, read, () => EMPTY_CLINIC);
}

/** 이 기기 시간대의 오늘 날짜, 2026-11-30 꼴. */
export const today = () => new Date().toLocaleDateString("sv-SE");

/** QR과 링크에 넣는 주소의 앞부분. 지금 열려 있는 주소다 — README '배포와 접근 제한' 참고. */
export const appBase = () => location.origin + location.pathname;

/** 예전 판이 점검표 체크를 따로 두던 키. 의원 설정(ready)으로 옮기기 전의 것을 한 번 읽는다. */
const OLD_READY_KEY = "naru-clinic-ready";

export function readReadyDone(): string[] {
  const now = read().ready;
  if (now.length) return now;
  try {
    const saved = JSON.parse(localStorage.getItem(OLD_READY_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
