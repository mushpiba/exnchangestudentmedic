// 테스트 계정(2026-12-02). 로그인하지 않고 병·의원 화면과 환자 '내 정보'를 끝까지 시험해 보려고 둔다. 공개 출시 때 지운다.
// 서버에 계정을 만들지 않고 비밀번호도 코드에 넣지 않는다: 켜면 그쪽 서버가 이 브라우저 안의 검토 서버(localStorage)로 바뀐다.
// 그래서 테스트 데이터는 이 기기에만 있다. 의원 화면과 환자 화면을 같이 시험하려면 같은 기기의 두 탭에서 연다.
// 켜고 끌 때 페이지를 다시 불러온다 — 서버는 앱이 처음 뜰 때 한 번 정해진다.

const KEY = { clinic: "naru-test-clinic", patient: "naru-test-patient" } as const;
export type TestSide = keyof typeof KEY;

function on(side: TestSide) {
  try {
    return localStorage.getItem(KEY[side]) === "1";
  } catch {
    return false;
  }
}

export const TEST_CLINIC = on("clinic");
export const TEST_PATIENT = on("patient");

/** 테스트 계정으로 들어간다. seed는 다시 불러오기 전에 테스트 데이터를 써 넣는다. */
export function enterTest(side: TestSide, seed: () => void) {
  try {
    seed();
    localStorage.setItem(KEY[side], "1");
  } catch {
    return; // 사생활 보호 모드: 저장소가 없으면 테스트 계정도 쓸 수 없다
  }
  location.reload();
}

/** 테스트를 끝내고 테스트 데이터(stores)를 지운다. */
export function leaveTest(side: TestSide, stores: string[]) {
  try {
    localStorage.removeItem(KEY[side]);
    stores.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
  location.reload();
}
