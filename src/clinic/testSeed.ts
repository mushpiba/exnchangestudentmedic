// 의원 테스트 계정(src/lib/testMode.ts)의 견본 데이터. 의원·환자 이름과 답은 지어낸 것이다. 공개 출시 때 함께 지운다.
// 들어가면 동의와 첫 설정을 마친 의원이 열리고, 오늘 온 환자 두 명(답한 사람, 등록만 한 사람)과 어제 진료가 끝난 한 명이 있다.
// '가입부터 다시'는 의원이 없는 상태로 되돌려 동의 → 첫 설정 → 질문지 순서를 처음부터 해 보게 한다.
import { BASIC_LINES, DESK_DEFAULT, deskIndex } from "../content/desk";
import type { MessageKey } from "../i18n";
import { enterTest, leaveTest } from "../lib/testMode";
import { CLINIC_TEST_KEY, today } from "./profile";
import { TEST_STORE, forgetVisitLocally, myVisits, seoulDay, type PreviewStore } from "./server";

const CODE = "test0000";

function write(ready: boolean) {
  localStorage.removeItem(CLINIC_TEST_KEY);
  const store: PreviewStore = { clinic: null, visits: [], messages: [] };
  if (ready) {
    const ago = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const n = (k: string) => "n" + deskIndex(k as MessageKey);
    const sheet = {
      picked: DESK_DEFAULT.filter((i) => BASIC_LINES.has(i)),
      own: [{ kind: "ask" as const, ko: "진료 뒤 약국에도 들르시나요?" }],
    };
    const yesterday = seoulDay(new Date(Date.now() - 86400000));
    store.clinic = {
      code: CODE,
      name: "나루 테스트의원",
      nameEn: "NARU Test Clinic",
      profile: {
        address: "인천 미추홀구 (테스트 주소)",
        addressEn: "Michuhol-gu, Incheon (test address)",
        phone: "032-000-0000",
        hours: "평일 09:00–18:00",
        depts: ["내과", "가정의학과"],
        speaks: ["en-US"],
        phoneInterp: true,
        setupAt: today(),
        sheetAt: today(),
        kitAt: "",
        ready: [],
      },
      sheet,
      agreedAt: ago(7 * 24 * 60),
      updatedAt: ago(60),
      // 임시 휴진을 시험하려고 지도에 있는 실제 의원 자리 하나를 빌려 쓴다(이 브라우저 안에서만 보인다).
      mapPlace: "n368756853",
    };
    store.visits = [
      {
        id: "test-v1",
        token: "test-t1",
        day: seoulDay(),
        createdAt: ago(40),
        name: "Aziz Karimov",
        locale: "uz",
        sheet,
        answers: {
          [n("staff.q.firstVisit")]: "yes",
          [n("staff.q.reservation")]: "no",
          [n("staff.q.insurance")]: "yes",
          [n("staff.q.fever")]: "yes",
          [n("staff.q.worse")]: "no",
          [n("staff.q.regularMeds")]: "no",
          [n("staff.q.drugAllergy")]: "unknown",
          [n("staff.q.pregnant")]: "no",
          o0: "yes",
        },
        answeredAt: ago(37),
        medsAt: null,
        consentAt: ago(40),
        calledAt: null,
        doneAt: null,
      },
      {
        id: "test-v2",
        token: "test-t2",
        day: seoulDay(),
        createdAt: ago(8),
        name: "Anna Petrova",
        locale: "ru-RU",
        sheet,
        answers: {},
        answeredAt: null,
        medsAt: null,
        consentAt: ago(8),
        calledAt: null,
        doneAt: null,
      },
      {
        id: "test-v3",
        token: "test-t3",
        day: yesterday,
        createdAt: ago(26 * 60),
        name: "Nguyen Thi Lan",
        locale: "vi-VN",
        sheet,
        answers: { [n("staff.q.firstVisit")]: "no", [n("staff.q.insurance")]: "yes", [n("staff.q.fever")]: "no" },
        answeredAt: ago(26 * 60 - 3),
        medsAt: null,
        consentAt: ago(26 * 60),
        calledAt: ago(25 * 60),
        doneAt: ago(24 * 60),
      },
    ];
    store.messages = [
      {
        id: "test-m1",
        visit: "test-v1",
        kind: "ask",
        body: { line: deskIndex("staff.q.chestPain" as MessageKey) },
        answer: { a: "no" },
        createdAt: ago(30),
        seenAt: ago(29),
        answeredAt: ago(28),
      },
      { id: "test-m2", visit: "test-v3", kind: "call", body: { to: "room", room: "1" }, answer: { a: "coming" }, createdAt: ago(25 * 60), seenAt: ago(25 * 60), answeredAt: ago(25 * 60) },
    ];
  }
  localStorage.setItem(TEST_STORE, JSON.stringify(store));
}

/** 로그인 화면의 '테스트 계정으로 들어가기'. */
export const startClinicTest = () => enterTest("clinic", () => write(true));

/** 의원이 없는 상태로 되돌린다: 동의 → 첫 설정 → 질문지를 처음부터. */
export function restartClinicTest() {
  write(false);
  location.reload();
}

/** 테스트를 끝내고 테스트 데이터를 지운다. 다른 탭에서 테스트 의원에 등록한 환자 쪽 기록도 지운다. 로그인 화면으로 돌아간다. */
export function endClinicTest() {
  myVisits()
    .filter((v) => v.code === CODE)
    .forEach((v) => forgetVisitLocally(v.id));
  leaveTest("clinic", [TEST_STORE, CLINIC_TEST_KEY]);
}
