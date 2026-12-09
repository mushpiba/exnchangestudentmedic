// 환자 테스트 계정(src/lib/testMode.ts)의 견본 데이터. 카드와 건강 정보는 지어낸 것이다. 공개 출시 때 함께 지운다.
// 들어가면 기록 저장에 동의한 상태로, 증상 카드 두 장, 즐겨찾는 병원·약국 두 곳, 기본 건강 정보가 있다.
import { cardLines, emptyCard, type Card } from "../state/card";
import { enterTest, leaveTest } from "../lib/testMode";
import { PATIENT_TEST_STORE, type LocalStore, type SavedCard } from "./server";

function saved(id: string, daysAgo: number, patch: Partial<Card>): SavedCard {
  const card = { ...emptyCard(), ...patch };
  return { id, at: new Date(Date.now() - daysAgo * 86400000).toISOString(), locale: "en-US", lines: cardLines(card), card };
}

function write() {
  const store: LocalStore = {
    consentAt: new Date(Date.now() - 14 * 86400000).toISOString(),
    data: {
      insurance: [],
      insuranceDetails: {},
      cards: [
        saved("test-c1", 3, {
          main: "fever",
          temp: "38.2",
          onset: "yesterday",
          assoc: ["cough", "soreThroat"],
          allergy: "yes",
          allergyKinds: ["penicillin"],
          take: "none",
          past: ["asthma"],
        }),
        saved("test-c2", 21, { main: "headache", onset: "today", pain: 5, allergy: "yes", allergyKinds: ["penicillin"], take: "none", past: ["asthma"] }),
      ],
      places: [
        { id: "n368757002", name: "김훈수내과의원", nameEn: "Gimhunsu Internal Medicine Clinic", kind: "clinic", lat: 37.465947, lng: 126.634814 },
        { id: "n4741732568", name: "다나약국", kind: "pharmacy", lat: 37.464357, lng: 126.668391 },
      ],
      health: {
        allergy: ["penicillin"],
        allergyText: "",
        past: ["asthma"],
        meds: "Salbutamol inhaler (when needed)",
        contact: "Friend · 010-0000-0000",
      },
    },
  };
  localStorage.setItem(PATIENT_TEST_STORE, JSON.stringify(store));
}

/** 내 정보 로그인 화면의 '테스트 계정으로 둘러보기'. */
export const startPatientTest = () => enterTest("patient", write);

/** 테스트를 끝내고 테스트 데이터를 지운다. */
export const endPatientTest = () => leaveTest("patient", [PATIENT_TEST_STORE]);
