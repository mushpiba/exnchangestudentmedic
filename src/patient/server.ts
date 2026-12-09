// 환자 계정의 서버 쪽(2026-12-02 대표자 결정). 로그인한 학생의 '내 정보': 저장한 증상 카드, 즐겨찾는 병원·약국,
// 기본 건강 정보와 비상 연락처. 04번 결정 10의 두 번째 예외다 — 학생이 따로 동의하고 '저장'을 누른 것만 그 학생 계정에 남는다.
// supabase/patient.sql의 함수를 부른다. 의원 계정과 같은 Supabase 프로젝트, 같은 6자리 코드 로그인이고, 로그인 저장 이름
// (naru-patient-auth)만 나눠 한 기기에서 의원 화면과 따로 로그인된다.
// VITE_SUPABASE_*가 없으면(검토 모드) 또는 테스트 계정(src/lib/testMode.ts)을 켜면 이 브라우저(localStorage) 안에서만 돈다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Card, Line } from "../state/card";
import { readCoverage, readPlanDetails, type Coverage, type PlanDetails } from "./insurance";
import { LIVE, type Session } from "../clinic/server";
import { TEST_PATIENT } from "../lib/testMode";

/** 학생이 동의한 문구의 판. me.consent* 문구를 고치면 날짜를 바꾼다. */
export const ME_CONSENT_VERSION = "2026-12-09";

/** lines는 보여 주려고, card는 '이 카드로 다시 시작'에 쓰려고 둔다. */
export type SavedCard = { id: string; at: string; locale: string; lines: Line[]; card: Card };
/** 지도의 장소를 그때 모습 그대로. 지도 자료가 바뀌어도 목록이 깨지지 않게. */
export type FavPlace = { id: string; name: string; nameEn?: string; kind: string; lat: number; lng: number; phone?: string; emergency?: boolean };
export type Health = { allergy: string[]; allergyText: string; past: string[]; meds: string; contact: string };
export type MeData = { cards: SavedCard[]; places: FavPlace[]; health: Health; insurance: Coverage[]; insuranceDetails: PlanDetails };
/** 동의한 학생의 기록. 동의하지 않았으면 서버는 null을 돌려준다. */
export type MeRow = { consentAt: string; data: MeData };

export const emptyHealth = (): Health => ({ allergy: [], allergyText: "", past: [], meds: "", contact: "" });
export const emptyData = (): MeData => ({ cards: [], places: [], health: emptyHealth(), insurance: [], insuranceDetails: {} });
const fill = (d: Partial<MeData> | null | undefined): MeData => {
  const insurance = readCoverage(d?.insurance);
  return { ...emptyData(), ...d, insurance, insuranceDetails: readPlanDetails(insurance, d?.insuranceDetails), health: { ...emptyHealth(), ...d?.health } };
};

export interface PatientServer {
  mode: "live" | "preview" | "test";
  session(): Promise<Session>;
  onSession(cb: (s: Session) => void): () => void;
  /** 이메일로 6자리 코드를 보낸다. 처음 쓰는 이메일이면 그대로 가입된다. */
  sendCode(email: string): Promise<void>;
  verify(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  load(): Promise<MeRow | null>;
  agree(version: string): Promise<void>;
  /** 동의한 뒤에만 저장된다. */
  save(data: MeData): Promise<void>;
  /** 기록을 모두 지우고 동의도 거둔다. */
  erase(): Promise<void>;
}

let server: Promise<PatientServer> | null = null;
export const getPatientServer = () =>
  (server ??= TEST_PATIENT ? Promise.resolve(createLocal(PATIENT_TEST_STORE)) : LIVE ? createLive() : Promise.resolve(createLocal(PREVIEW_STORE)));

// ------------------------------------------------------------------------------------------------
// 실서버

async function createLive(): Promise<PatientServer> {
  const { createClient } = await import("@supabase/supabase-js");
  const db: SupabaseClient = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY, {
    auth: { storage: localStorage, storageKey: "naru-patient-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  const toSession = (email?: string | null): Session => (email ? { email } : null);
  return {
    mode: "live",
    async session() {
      const { data } = await db.auth.getSession();
      return toSession(data.session?.user.email);
    },
    onSession(cb) {
      const { data } = db.auth.onAuthStateChange((_e, s) => setTimeout(() => cb(toSession(s?.user.email)), 0));
      return () => data.subscription.unsubscribe();
    },
    async sendCode(email) {
      const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw new Error(error.message);
    },
    async verify(email, code) {
      const { error } = await db.auth.verifyOtp({ email, token: code.trim(), type: "email" });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await db.auth.signOut();
    },
    async load() {
      const row = await call<{ consentAt: string | null; data: Partial<MeData> } | null>("my_record");
      return row?.consentAt ? { consentAt: row.consentAt, data: fill(row.data) } : null;
    },
    agree: (version) => call("agree_record", { p_version: version }),
    save: (data) => call("save_record", { p_data: data }),
    erase: () => call("erase_record"),
  };
}

// ------------------------------------------------------------------------------------------------
// 이 브라우저 안에서: 검토 모드와 테스트 계정. 늘 로그인한 것으로 본다.

const PREVIEW_STORE = "naru-patient-preview";
/** 환자 테스트 계정의 저장소. */
export const PATIENT_TEST_STORE = "naru-patient-test";
export type LocalStore = { consentAt: string | null; data: MeData };

function createLocal(store: string): PatientServer {
  const test = store === PATIENT_TEST_STORE;
  const read = (): LocalStore => {
    try {
      const s = JSON.parse(localStorage.getItem(store) ?? "null");
      if (s && typeof s === "object") return { consentAt: s.consentAt ?? null, data: fill(s.data) };
    } catch {
      /* fall through */
    }
    return { consentAt: null, data: emptyData() };
  };
  const write = (s: LocalStore) => localStorage.setItem(store, JSON.stringify(s));
  return {
    mode: test ? "test" : "preview",
    session: async () => ({ email: test ? "테스트 계정 · 이 기기" : "검토 모드 · 이 기기" }),
    onSession: () => () => undefined,
    sendCode: async () => undefined,
    verify: async () => undefined,
    // 테스트 계정의 로그아웃은 테스트를 끝내는 것이다.
    signOut: async () => {
      if (test) (await import("./testSeed")).endPatientTest();
    },
    async load() {
      const s = read();
      return s.consentAt ? { consentAt: s.consentAt, data: s.data } : null;
    },
    async agree() {
      const s = read();
      write({ ...s, consentAt: s.consentAt ?? new Date().toISOString() });
    },
    async save(data) {
      const s = read();
      if (!s.consentAt) throw new Error("consent required");
      write({ ...s, data });
    },
    async erase() {
      write({ consentAt: null, data: emptyData() });
    },
  };
}
