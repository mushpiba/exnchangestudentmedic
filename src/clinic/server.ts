// 의원 계정과 환자 목록의 서버 쪽. supabase/clinic.sql의 함수를 부른다.
// VITE_SUPABASE_URL·VITE_SUPABASE_KEY가 없으면 '검토 모드'로 돈다: 서버 없이 이 브라우저(localStorage) 안에서만,
// 한 기기의 두 탭(환자 탭, 접수대 탭)으로 흐름 전체를 시험하고 보여 줄 수 있다.
// 게시판·버디(src/campus)는 VITE_CAMPUS_*로 따로 켠다 — 그쪽은 6자리 코드 메일이 있어야 해서다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "../i18n/locales";
import type { OwnLine } from "../content/desk";
import { TEST_CLINIC } from "../lib/testMode";

export const LIVE = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_KEY);

/** 보관 기간. supabase/clinic.sql의 clinic_retention()과 같아야 한다. */
export const KEEP_DAYS = 90;
/** 환자가 동의한 문구의 판. 동의 문구(visit.consent*)를 고치면 날짜를 바꾼다. */
export const CONSENT_VERSION = "2026-12-01b";

export type Answer = "yes" | "no" | "unknown";
export type ServerSheet = { picked: number[]; own: OwnLine[] };
export type MsgKind = "call" | "ask" | "tell" | "form" | "consent" | "homecare";

export type CallBody = { to: "desk" | "room"; room?: string };
/** line: 접수 질문지 문장 번호(DESK_LINES), k: 미리 번역해 둔 다른 문장의 키(검사·처치실 음성 보드),
 *  ko: 직원이 적은 한국어(환자 화면에서 기계 번역). */
export type LineBody = { line?: number; k?: string; ko?: string };
export type FormBody = { title: string; picked: number[]; own: OwnLine[] };
export type FeeItem = { k?: string; ko: string; won: number };
export type ConsentBody = { items: FeeItem[] };
export type HomecareBody = { lines: number[]; next?: string };

/** 환자가 이름으로 찾아 고른 고향 약. key는 src/content/foreign-meds.json의 제품 키. */
export type MedFound = { key: string; name: string };
/** 환자가 보낸 약. 사진은 jpeg data URL. */
export type Meds = { photos?: string[]; found?: MedFound[] };

export type Msg = {
  id: string;
  kind: MsgKind;
  body: Record<string, unknown>;
  answer: Record<string, unknown> | null;
  createdAt: string;
  seenAt?: string | null;
  answeredAt?: string | null;
};

export type VisitSummary = {
  id: string;
  createdAt: string;
  name: string;
  locale: string;
  sheet: ServerSheet;
  answers: Record<string, Answer>;
  /** 기본 질문지에 답한 시각. 없으면 등록만 하고 아직 답하지 않았다. */
  answeredAt: string | null;
  /** 약 사진·약 이름을 마지막으로 보낸 시각. */
  medsAt: string | null;
  calledAt: string | null;
  doneAt: string | null;
  open: number;
  unseen: number;
};
export type VisitDetail = VisitSummary & { day: string; consentAt: string; medPhotos: number; medFound: MedFound[]; messages: Msg[] };

export type ClinicRow = {
  code: string;
  name: string;
  nameEn: string;
  profile: Record<string, unknown>;
  sheet: ServerSheet | null;
  agreedAt: string | null;
  /** 마지막으로 NARU에 보낸 지도 등록 대행 신청. */
  listingAt?: string | null;
  listingStatus?: string | null;
  /** NARU가 연결한 지도 자리(hira-places.json·osm-places.json의 장소 id). 임시 휴진이 지도의 이 자리에 보인다(clinic_v3.sql). */
  mapPlace?: string | null;
};

/** 오늘 휴진인 의원의 지도 자리와 휴진이 끝나는 날(YYYY-MM-DD). */
export type LanguageRequest = { locale: Locale; status: "pending" | "approved" | "declined" };
export type PlaceLanguages = { place: string; languages: Locale[] };
export type Closure = { place: string; until: string };

export type Inbox = {
  clinic: { name: string; nameEn: string };
  createdAt: string;
  keepUntil: string;
  locale: string;
  name: string;
  sheet: ServerSheet;
  answers: Record<string, Answer>;
  answeredAt: string | null;
  medPhotos: number;
  medFound: MedFound[];
  messages: Msg[];
};

export type Session = { email: string } | null;

export interface Server {
  mode: "live" | "preview";
  session(): Promise<Session>;
  onSession(cb: (s: Session) => void): () => void;
  /** 이메일로 6자리 코드를 보낸다. 처음 쓰는 이메일이면 그대로 가입된다(결정 32). */
  sendCode(email: string): Promise<void>;
  verify(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  myClinic(): Promise<ClinicRow | null>;
  saveClinic(p: { name: string; nameEn: string; profile: Record<string, unknown>; sheet: ServerSheet | null; agree: boolean }): Promise<string>;
  days(from: string, to: string): Promise<{ d: string; n: number }[]>;
  visits(day: string): Promise<VisitSummary[]>;
  visit(id: string): Promise<VisitDetail>;
  send(visit: string, kind: MsgKind, body: object): Promise<string>;
  finish(visit: string, done: boolean): Promise<void>;
  remove(visit: string): Promise<void>;
  /** 환자가 보낸 약 사진과 약 이름. 사진이 크므로 목록·환자 화면과 따로 부른다. */
  meds(visit: string): Promise<Meds>;
  /** 구글·네이버 다국어 등록 대행을 NARU에 맡긴다. 보낸 시각을 돌려준다. */
  sendListing(body: Record<string, unknown>): Promise<string>;
  /** 오늘 휴진인 의원들(계정 없이). 환자 지도가 쓴다. */
  languageRequests(): Promise<LanguageRequest[]>;
  requestLanguage(locale: Locale): Promise<void>;
  mapLanguages(): Promise<PlaceLanguages[]>;
  closures(): Promise<Closure[]>;
  // 환자 쪽(계정 없음)
  clinicSheet(code: string): Promise<{ name: string; nameEn: string; sheet: ServerSheet; accepts: boolean } | null>;
  submit(p: { code: string; locale: string; name: string; answers: Record<string, Answer>; consent: { version: string; personal: true; sensitive: true } }): Promise<{ id: string; token: string }>;
  inbox(id: string, token: string): Promise<Inbox>;
  /** 등록한 뒤 기본 질문지에 답한다(고쳐 답할 수 있다). */
  answerSheet(id: string, token: string, answers: Record<string, Answer>): Promise<void>;
  /** 약: photos는 더하고(마지막 3장), found는 통째로 바꾸고, clear는 사진을 지운다. */
  saveMeds(id: string, token: string, meds: { photos?: string[]; found?: MedFound[]; clear?: boolean }): Promise<void>;
  answer(id: string, token: string, msg: string, answer: object): Promise<void>;
  forget(id: string, token: string): Promise<void>;
}

/** 한국 날짜 "2026-12-01". 달력과 목록은 이 날짜로 묶는다. */
export const seoulDay = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });

let server: Promise<Server> | null = null;
// 테스트 계정(src/lib/testMode.ts)을 켜면 실서버가 있어도 이 브라우저 안의 테스트 저장소를 쓴다.
export const getServer = () =>
  (server ??= TEST_CLINIC ? Promise.resolve(createPreview(TEST_STORE)) : LIVE ? createLive() : Promise.resolve(createPreview()));

// ------------------------------------------------------------------------------------------------
// 실서버

async function createLive(): Promise<Server> {
  const { createClient } = await import("@supabase/supabase-js");
  const db: SupabaseClient = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_KEY, {
    // 접수대 PC는 한 번 로그인해 두고 쓴다. 학교 게시판(sessionStorage)과 저장 이름을 나눈다.
    auth: { storage: localStorage, storageKey: "naru-clinic-auth", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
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
    myClinic: () => call<ClinicRow | null>("my_clinic"),
    saveClinic: (p) =>
      call<string>("save_clinic", { p_name: p.name, p_name_en: p.nameEn, p_profile: p.profile, p_sheet: p.sheet, p_agree: p.agree }),
    days: (from, to) => call<{ d: string; n: number }[]>("clinic_days", { p_from: from, p_to: to }),
    visits: (day) => call<VisitSummary[]>("clinic_visits", { p_day: day }),
    visit: (id) => call<VisitDetail>("clinic_visit", { p_visit: id }),
    send: (visit, kind, body) => call<string>("send_to_visit", { p_visit: visit, p_kind: kind, p_body: body }),
    finish: (visit, done) => call("finish_visit", { p_visit: visit, p_done: done }),
    remove: (visit) => call("delete_visit", { p_visit: visit }),
    meds: (visit) => call<Meds>("clinic_meds", { p_visit: visit }),
    sendListing: (body) => call<string>("send_listing", { p_body: body }),
    languageRequests: () => call("my_language_requests"),
    requestLanguage: (locale) => call("request_clinic_language", { p_locale: locale }),
    mapLanguages: () => call("map_languages"),
    closures: () => call<Closure[]>("map_closures"),
    clinicSheet: (code) => call("clinic_sheet", { p_code: code }),
    async submit(p) {
      const rows = await call<{ visit_id: string; visit_token: string }[]>("submit_visit", {
        p_code: p.code,
        p_locale: p.locale,
        p_name: p.name,
        p_answers: p.answers,
        p_consent: p.consent,
      });
      return { id: rows[0].visit_id, token: rows[0].visit_token };
    },
    inbox: (id, token) => call<Inbox>("visit_inbox", { p_visit: id, p_token: token }),
    answerSheet: (id, token, answers) => call("answer_visit", { p_visit: id, p_token: token, p_answers: answers }),
    saveMeds: (id, token, meds) => call("save_meds", { p_visit: id, p_token: token, p_meds: meds }),
    answer: (id, token, msg, answer) => call("answer_message", { p_visit: id, p_token: token, p_message: msg, p_answer: answer }),
    forget: (id, token) => call("forget_visit", { p_visit: id, p_token: token }),
  };
}

// ------------------------------------------------------------------------------------------------
// 검토 모드: 서버 없이 이 브라우저 안에서. 같은 기기의 다른 탭에서도 보이도록 localStorage에 둔다.
// 실서버와 같은 규칙(동의 필수, 토큰 확인, 동의서 서명은 한 번, 보관 기간)을 흉내 낸다.

export type PreviewStore = {
  clinic: (ClinicRow & { updatedAt: string }) | null;
  visits: (Omit<VisitDetail, "open" | "unseen" | "messages" | "medPhotos" | "medFound"> & { token: string; meds?: Meds })[];
  messages: (Msg & { visit: string })[];
  languageRequests?: LanguageRequest[];
  listings?: { at: string; body: Record<string, unknown> }[];
};
const STORE = "naru-preview-server";
/** 의원 테스트 계정의 저장소. 검토 모드 저장소와 나눈다. */
export const TEST_STORE = "naru-test-server";

function loadStore(key: string): PreviewStore {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? "null");
    if (s && typeof s === "object") return s as PreviewStore;
  } catch {
    /* fall through */
  }
  return { clinic: null, visits: [], messages: [] };
}
function keepStore(s: PreviewStore, key: string) {
  const cutoff = Date.now() - KEEP_DAYS * 86400000;
  const alive = new Set(s.visits.filter((v) => Date.parse(v.createdAt) >= cutoff).map((v) => v.id));
  s.visits = s.visits.filter((v) => alive.has(v.id));
  s.messages = s.messages.filter((m) => alive.has(m.visit));
  localStorage.setItem(key, JSON.stringify(s));
}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
const now = () => new Date().toISOString();
const fail = (m: string) => Promise.reject(new Error(m));

export function createPreview(store = STORE): Server {
  const test = store === TEST_STORE;
  const load = () => loadStore(store);
  const keep = (s: PreviewStore) => keepStore(s, store);
  const summary = (s: PreviewStore, v: PreviewStore["visits"][number]): VisitSummary => {
    const mine = s.messages.filter((m) => m.visit === v.id);
    return {
      id: v.id,
      createdAt: v.createdAt,
      name: v.name,
      locale: v.locale,
      sheet: v.sheet,
      answers: v.answers,
      answeredAt: v.answeredAt ?? null,
      medsAt: v.medsAt ?? null,
      calledAt: v.calledAt,
      doneAt: v.doneAt,
      open: mine.filter((m) => !m.answeredAt && ["ask", "form", "consent"].includes(m.kind)).length,
      unseen: mine.filter((m) => !m.seenAt).length,
    };
  };
  const byToken = (s: PreviewStore, id: string, token: string) => s.visits.find((v) => v.id === id && v.token === token);
  const strip = ({ visit: _v, ...m }: PreviewStore["messages"][number]): Msg => m;
  return {
    mode: "preview",
    session: async () => ({ email: test ? "테스트 계정 · 이 기기" : "검토 모드 · 이 기기" }),
    onSession: () => () => undefined,
    sendCode: async () => undefined,
    verify: async () => undefined,
    // 테스트 계정의 로그아웃은 테스트를 끝내는 것이다(testSeed.ts).
    signOut: async () => {
      if (test) (await import("./testSeed")).endClinicTest();
    },
    myClinic: async () => load().clinic,
    async saveClinic(p) {
      const s = load();
      if (!s.clinic && !p.agree) return fail("agreement required");
      s.clinic = {
        // 실서버의 save_clinic처럼 저장하지 않는 칸(지도 등록 신청, 지도 자리)은 그대로 둔다.
        ...s.clinic,
        code: s.clinic?.code ?? (test ? "test0000" : "preview0"),
        name: p.name,
        nameEn: p.nameEn,
        profile: p.profile,
        sheet: p.sheet ?? s.clinic?.sheet ?? null,
        agreedAt: s.clinic?.agreedAt ?? (p.agree ? now() : null),
        updatedAt: now(),
      };
      keep(s);
      return s.clinic.code;
    },
    async days(from, to) {
      const s = load();
      keep(s);
      const n = new Map<string, number>();
      s.visits.filter((v) => v.day >= from && v.day <= to).forEach((v) => n.set(v.day, (n.get(v.day) ?? 0) + 1));
      return [...n].sort().map(([d, c]) => ({ d, n: c }));
    },
    async visits(day) {
      const s = load();
      return s.visits.filter((v) => v.day === day).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((v) => summary(s, v));
    },
    async visit(id) {
      const s = load();
      const v = s.visits.find((x) => x.id === id);
      if (!v) return fail("not found");
      const { token: _t, meds, ...rest } = v;
      return {
        ...rest,
        ...summary(s, v),
        medPhotos: meds?.photos?.length ?? 0,
        medFound: meds?.found ?? [],
        messages: s.messages.filter((m) => m.visit === id).map(strip),
      };
    },
    async send(visit, kind, body) {
      const s = load();
      const v = s.visits.find((x) => x.id === visit);
      if (!v) return fail("not found");
      const m = { id: uid(), visit, kind, body: body as Record<string, unknown>, answer: null, createdAt: now(), seenAt: null, answeredAt: null };
      s.messages.push(m);
      if (kind === "call") v.calledAt = now();
      keep(s);
      return m.id;
    },
    async finish(visit, done) {
      const s = load();
      const v = s.visits.find((x) => x.id === visit);
      if (!v) return fail("not found");
      v.doneAt = done ? now() : null;
      keep(s);
    },
    async remove(visit) {
      const s = load();
      s.visits = s.visits.filter((v) => v.id !== visit);
      keep(s);
    },
    async meds(visit) {
      const v = load().visits.find((x) => x.id === visit);
      if (!v) return fail("not found");
      return v.meds ?? {};
    },
    async sendListing(body) {
      const s = load();
      const at = now();
      s.listings = [...(s.listings ?? []), { at, body }];
      if (s.clinic) Object.assign(s.clinic, { listingAt: at, listingStatus: "new" });
      keep(s);
      return at;
    },
    languageRequests: async () => load().languageRequests ?? [],
    async requestLanguage(locale) {
      const s = load();
      if (!s.clinic?.agreedAt) throw new Error("agreement required");
      const requests = s.languageRequests ?? [];
      const existing = requests.find((r) => r.locale === locale);
      if (existing && existing.status !== "declined") return;
      s.languageRequests = [...requests.filter((r) => r.locale !== locale), { locale, status: "pending" }];
      keep(s);
    },
    async mapLanguages() {
      const s = load();
      const place = s.clinic?.mapPlace;
      const languages = (s.languageRequests ?? []).filter((r) => r.status === "approved").map((r) => r.locale);
      return place && languages.length ? [{ place, languages }] : [];
    },
    async closures() {
      const c = load().clinic;
      const p = (c?.profile ?? {}) as { closedFrom?: string; closedUntil?: string };
      const d = seoulDay();
      return c?.mapPlace && c.agreedAt && p.closedFrom && p.closedUntil && p.closedFrom <= d && p.closedUntil >= d
        ? [{ place: c.mapPlace, until: p.closedUntil }]
        : [];
    },
    async clinicSheet(code) {
      const c = load().clinic;
      return c && c.code === code ? { name: c.name, nameEn: c.nameEn, sheet: c.sheet ?? { picked: [], own: [] }, accepts: !!c.agreedAt } : null;
    },
    async submit(p) {
      const s = load();
      if (!p.consent.personal || !p.consent.sensitive || !p.consent.version) return fail("consent required");
      if (!s.clinic || s.clinic.code !== p.code || !s.clinic.agreedAt) return fail("no such clinic");
      if (!p.name.trim()) return fail("name");
      const v = {
        id: uid(),
        token: uid(),
        day: seoulDay(),
        createdAt: now(),
        name: p.name.trim().slice(0, 60),
        locale: p.locale,
        sheet: s.clinic.sheet ?? { picked: [], own: [] },
        answers: p.answers,
        answeredAt: Object.keys(p.answers).length ? now() : null,
        medsAt: null,
        consentAt: now(),
        calledAt: null,
        doneAt: null,
      };
      s.visits.push(v);
      keep(s);
      return { id: v.id, token: v.token };
    },
    async inbox(id, token) {
      const s = load();
      const v = byToken(s, id, token);
      if (!v || !s.clinic) return fail("not found");
      s.messages.forEach((m) => {
        if (m.visit === id && !m.seenAt) m.seenAt = now();
      });
      keep(s);
      return {
        clinic: { name: s.clinic.name, nameEn: s.clinic.nameEn },
        createdAt: v.createdAt,
        keepUntil: new Date(Date.parse(v.createdAt) + KEEP_DAYS * 86400000).toISOString(),
        locale: v.locale,
        name: v.name,
        sheet: v.sheet,
        answers: v.answers,
        answeredAt: v.answeredAt ?? null,
        medPhotos: v.meds?.photos?.length ?? 0,
        medFound: v.meds?.found ?? [],
        messages: s.messages.filter((m) => m.visit === id).map(strip),
      };
    },
    async answerSheet(id, token, answers) {
      const s = load();
      const v = byToken(s, id, token);
      if (!v) return fail("not found");
      v.answers = answers;
      v.answeredAt = now();
      keep(s);
    },
    async saveMeds(id, token, meds) {
      const s = load();
      const v = byToken(s, id, token);
      if (!v) return fail("not found");
      if (meds.photos?.some((p) => !p.startsWith("data:image/jpeg;base64,") || p.length > 150000)) return fail("bad photo");
      const m: Meds = { photos: meds.clear ? [] : [...(v.meds?.photos ?? [])], found: v.meds?.found ?? [] };
      if (meds.photos) m.photos = [...(m.photos ?? []), ...meds.photos].slice(-3);
      if (meds.found) m.found = meds.found.slice(0, 10);
      v.meds = m;
      v.medsAt = now();
      keep(s);
    },
    async answer(id, token, msg, answer) {
      const s = load();
      if (!byToken(s, id, token)) return fail("not found");
      const m = s.messages.find((x) => x.id === msg && x.visit === id);
      if (!m || (m.kind === "consent" && m.answeredAt)) return fail("not found");
      m.answer = answer as Record<string, unknown>;
      m.answeredAt = now();
      keep(s);
    },
    async forget(id, token) {
      const s = load();
      if (!byToken(s, id, token)) return fail("not found");
      s.visits = s.visits.filter((v) => v.id !== id);
      keep(s);
    },
  };
}

// ------------------------------------------------------------------------------------------------
// 환자 휴대폰에 남기는 것: 보낸 방문의 번호와 토큰. 이것이 있어야 의원에서 온 것을 받는다.

/** code: 의원 QR 코드. 같은 날 같은 QR을 다시 찍으면 새로 등록하지 않고 이 방문을 연다. */
export type MyVisit = { id: string; token: string; clinic: string; code?: string; at: string };
const MINE = "naru-my-visits";

export function myVisits(): MyVisit[] {
  try {
    const list = JSON.parse(localStorage.getItem(MINE) ?? "[]") as MyVisit[];
    const cutoff = Date.now() - KEEP_DAYS * 86400000;
    return Array.isArray(list) ? list.filter((v) => v && Date.parse(v.at) >= cutoff) : [];
  } catch {
    return [];
  }
}
export function rememberVisit(v: MyVisit) {
  try {
    localStorage.setItem(MINE, JSON.stringify([v, ...myVisits().filter((x) => x.id !== v.id)].slice(0, 20)));
  } catch {
    /* 사생활 보호 모드: 이 탭에서만 */
  }
}
export function forgetVisitLocally(id: string) {
  try {
    localStorage.setItem(MINE, JSON.stringify(myVisits().filter((x) => x.id !== id)));
  } catch {
    /* ignore */
  }
}
