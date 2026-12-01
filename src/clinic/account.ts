// 의원 계정 상태: 로그인했는지, 의원이 만들어졌는지, 환자 정보 처리 조건에 동의했는지.
// 의원 설정의 원본은 여전히 이 기기(profile.ts)다. 계정에는 같은 설정과 질문지를 올려 두고(환자 QR이 읽는다),
// 새 기기에서 로그인하면 계정의 설정을 기기로 내려받는다.
import { useCallback, useEffect, useState } from "react";
import { getServer, LIVE, type ClinicRow, type Server, type Session } from "./server";
import { saveClinic as saveDevice, type ClinicProfile } from "./profile";

export function useAccount() {
  const [server, setServer] = useState<Server | null>(null);
  const [session, setSession] = useState<Session>(null);
  const [clinic, setClinic] = useState<ClinicRow | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const s = await getServer();
    const who = await s.session();
    setSession(who);
    setClinic(who ? await s.myClinic().catch(() => null) : null);
    setReady(true);
  }, []);

  useEffect(() => {
    let off = () => {};
    getServer().then((s) => {
      setServer(s);
      off = s.onSession(() => refresh());
      refresh();
    });
    return () => off();
  }, [refresh]);

  return { server, session, clinic, ready, refresh, live: LIVE, active: !!(session && clinic?.agreedAt) };
}

/** 계정에 올리는 의원 설정. 교육한 직원 이름(trained)은 기기에만 둔다. */
function forServer(c: ClinicProfile) {
  const { sheet: _sheet, name: _name, nameEn: _nameEn, trained: _trained, ...rest } = c;
  return rest as Record<string, unknown>;
}

/** 질문지를 계정에 저장한다. 계정 QR(#/c/<코드>)은 그대로라 다시 인쇄하지 않아도 된다. */
export function pushSheet(server: Server, device: ClinicProfile, sheet: NonNullable<ClinicProfile["sheet"]>) {
  return server.saveClinic({ name: device.name, nameEn: device.nameEn, profile: forServer(device), sheet, agree: false });
}

/** 기기 설정을 계정으로 올리고 QR 코드를 돌려준다. 이 기기에 설정이 없고 계정에 있으면 거꾸로 내려받는다. */
export async function syncClinic(server: Server, device: ClinicProfile, row: ClinicRow | null, agree: boolean): Promise<string> {
  if (row && !device.setupAt && row.profile && Object.keys(row.profile).length) {
    saveDevice({ ...(row.profile as Partial<ClinicProfile>), name: row.name, nameEn: row.nameEn, sheet: row.sheet });
    return row.code;
  }
  return server.saveClinic({ name: device.name, nameEn: device.nameEn, profile: forServer(device), sheet: device.sheet, agree });
}
