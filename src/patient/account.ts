// 환자 계정 상태: 로그인했는지, 기록 저장에 동의했는지, 저장한 것. 화면 여럿(내 정보, 증상 카드, 지도)이 함께 쓴다.
// 고칠 때는 화면에 먼저 반영하고 서버에 올린다. 올리지 못하면 되돌리고 오류를 낸다 — 즐겨찾기를 빠르게 여러 번 눌러도
// 다음 변경이 앞의 변경 위에 쌓이게 하려는 것이다.
import { useSyncExternalStore } from "react";
import type { Card, Line } from "../state/card";
import type { Session } from "../clinic/server";
import { TEST_PATIENT } from "../lib/testMode";
import { ME_CONSENT_VERSION, getPatientServer, type FavPlace, type Health, type MeData, type MeRow, type PatientServer } from "./server";

type State = { server: PatientServer | null; session: Session; row: MeRow | null; ready: boolean };
let state: State = { server: null, session: null, row: null, ready: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export async function refreshMe() {
  const s = await getPatientServer();
  const who = await s.session();
  const row = who ? await s.load().catch(() => null) : null;
  set({ server: s, session: who, row, ready: true });
}

let started = false;
function subscribe(listener: () => void) {
  if (!started) {
    started = true;
    getPatientServer().then((s) => {
      set({ server: s });
      s.onSession(() => void refreshMe());
      void refreshMe();
    });
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useMe() {
  const st = useSyncExternalStore(subscribe, () => state, () => state);
  return { ...st, live: st.server?.mode === "live", test: TEST_PATIENT, active: !!(st.session && st.row) };
}

async function change(fn: (d: MeData) => MeData) {
  const { server, row } = state;
  if (!server || !row) throw new Error("not signed in");
  const next = { ...row, data: fn(row.data) };
  set({ row: next });
  try {
    await server.save(next.data);
  } catch (e) {
    if (state.row === next) set({ row });
    throw e;
  }
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

/** 최근 20장까지 둔다. */
export const saveCard = (card: Card, lines: Line[], locale: string) =>
  change((d) => ({ ...d, cards: [{ id: uid(), at: new Date().toISOString(), locale, lines, card }, ...d.cards].slice(0, 20) }));
export const removeCard = (id: string) => change((d) => ({ ...d, cards: d.cards.filter((c) => c.id !== id) }));
export const toggleFav = (p: FavPlace) =>
  change((d) => ({ ...d, places: d.places.some((x) => x.id === p.id) ? d.places.filter((x) => x.id !== p.id) : [p, ...d.places].slice(0, 50) }));
export const saveHealth = (health: Health) => change((d) => ({ ...d, health }));
export const saveInsurance = (insurance: MeData["insurance"], insuranceDetails: MeData["insuranceDetails"]) =>
  change((d) => ({ ...d, insurance, insuranceDetails }));

export async function agreeMe() {
  await state.server?.agree(ME_CONSENT_VERSION);
  await refreshMe();
}
export async function eraseMe() {
  await state.server?.erase();
  await refreshMe();
}
export async function signOutMe() {
  await state.server?.signOut();
  await refreshMe();
}
