// 의원 계정 상태: 로그인했는지, 의원이 만들어졌는지, 환자 정보 처리 조건에 동의했는지.
// 병·의원 화면은 로그인해야 쓴다(2026-12-01). 의원 설정·질문지·점검의 원본은 계정이고, 기기(profile.ts)는 그 사본이다.
// 기기에서 고치면 잠시 뒤 계정에 올리고, 새 기기나 다른 의원이 쓰던 기기에서 로그인하면 계정의 설정을 내려받는다.
// 교육한 직원 이름(trained)만 기기에 둔다.
// 상태는 화면 하나가 아니라 앱 전체가 함께 쓴다 — 화면마다 따로 물으면 같은 요청이 여러 번 나간다.
import { useEffect, useSyncExternalStore } from "react";
import { getServer, LIVE, type ClinicRow, type Server, type Session } from "./server";
import { saveClinic as saveDevice, useClinic, type ClinicProfile } from "./profile";
import { TEST_CLINIC } from "../lib/testMode";

type State = { server: Server | null; session: Session; clinic: ClinicRow | null; ready: boolean };
let state: State = { server: null, session: null, clinic: null, ready: false };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export async function refreshAccount() {
  const s = await getServer();
  const who = await s.session();
  const clinic = who ? await s.myClinic().catch(() => null) : null;
  set({ server: s, session: who, clinic, ready: true });
}

let started = false;
function subscribe(listener: () => void) {
  if (!started) {
    started = true;
    getServer().then((s) => {
      set({ server: s });
      s.onSession(() => void refreshAccount());
      void refreshAccount();
    });
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAccount() {
  const st = useSyncExternalStore(subscribe, () => state, () => state);
  // 테스트 계정은 실서버가 있어도 검토 서버로 돈다: live가 아니고, 로그인 화면을 거치지 않는다.
  return { ...st, refresh: refreshAccount, live: LIVE && !TEST_CLINIC, test: TEST_CLINIC, active: !!(st.session && st.clinic?.agreedAt) };
}

/** 계정에 올리는 의원 설정. 교육한 직원 이름(trained)과 이 기기가 누구 것인지(owner)는 기기에만 둔다. */
function forServer(c: ClinicProfile) {
  const { sheet: _sheet, name: _name, nameEn: _nameEn, trained: _trained, owner: _owner, ...rest } = c;
  return rest as Record<string, unknown>;
}

/** 키 순서와 상관없이 같은 값이면 같은 글. 바뀐 것이 없으면 올리지 않으려고. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.keys(v)
        .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + stable((v as Record<string, unknown>)[k]))
        .join(",") +
      "}"
    );
  return JSON.stringify(v ?? null);
}

/** 계정의 설정을 이 기기로 내려받는다. */
function pull(row: ClinicRow) {
  saveDevice({ ...(row.profile as Partial<ClinicProfile>), name: row.name, nameEn: row.nameEn, sheet: row.sheet, owner: row.code });
}

/** 질문지를 계정에 저장한다. 계정 QR(#/c/<코드>)은 그대로라 다시 인쇄하지 않아도 된다. */
export function pushSheet(server: Server, device: ClinicProfile, sheet: NonNullable<ClinicProfile["sheet"]>) {
  return server.saveClinic({ name: device.name, nameEn: device.nameEn, profile: forServer(device), sheet, agree: false });
}

/** 처음 동의할 때: 기기 설정으로 의원 계정을 만든다(이미 있으면 기기 설정을 올린다). QR 코드를 돌려준다. */
export async function createClinic(server: Server, device: ClinicProfile): Promise<string> {
  const code = await server.saveClinic({ name: device.name, nameEn: device.nameEn, profile: forServer(device), sheet: device.sheet, agree: true });
  saveDevice({ owner: code });
  return code;
}

/** 로그인해 있는 동안 기기 설정과 계정을 맞춘다. 병·의원 화면 맨 바깥에서 한 번 쓴다.
 *  - 이 기기가 다른 의원 것이었거나 비어 있으면 계정의 설정을 내려받는다.
 *  - 그 뒤로는 기기에서 고친 것을 1.5초 뒤 계정에 올린다. */
let lastPushed = "";
export function useProfileSync() {
  const { server, clinic, active } = useAccount();
  const device = useClinic();
  useEffect(() => {
    if (!active || !server || !clinic) return;
    if (device.owner !== clinic.code) {
      const hasServer = clinic.profile && Object.keys(clinic.profile).length > 0;
      // 예전 판에서 계정 없이 설정해 둔 기기(owner 없음)는 그 설정을 이 계정 것으로 삼는다.
      if (hasServer || device.owner) pull(clinic);
      else saveDevice({ owner: clinic.code });
      return;
    }
    // 서버가 자르는 길이에 맞추고, 기기에 질문지가 없으면 서버 것을 그대로 둔다(null은 '그대로'라는 뜻).
    const mine = { name: device.name.slice(0, 80), nameEn: device.nameEn.slice(0, 120), profile: forServer(device), sheet: device.sheet ?? clinic.sheet };
    const theirs = { name: clinic.name, nameEn: clinic.nameEn, profile: clinic.profile, sheet: clinic.sheet };
    const sig = stable(mine);
    // 같은 것을 두 번 올리지 않는다 — 서버가 무언가를 바꿔 저장해도 되풀이되지 않게.
    if (sig === stable(theirs) || sig === lastPushed) return;
    const id = setTimeout(() => {
      lastPushed = sig;
      server
        .saveClinic({ ...mine, agree: false })
        .then(() => refreshAccount())
        .catch(() => undefined);
    }, 1500);
    return () => clearTimeout(id);
  }, [device, active, clinic, server]);
}
