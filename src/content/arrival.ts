// 한국 첫 건강 준비(2026-12-07). 새로 온 유학생이 해 둘 일, 꼭 해야 하는 것과 권하는 것을 나눴다.
// 근거는 각 항목의 sources. 문구는 i18n의 arrival.<id>.title / arrival.<id>.body.
// 조사 → 별도 반박 검토를 거쳤다(medical-data-triple-check). 내용이 바뀌면 출처부터 다시 확인한다.
import type { MessageKey } from "../i18n";

export type ArrivalStep = {
  id: string;
  /** 법이나 규정으로 해야 하는 것. 아니면 권하는 것. */
  required: boolean;
  /** NARU 안에서 바로 할 수 있으면 그 화면. */
  to?: string[];
  sources: { label: string; url: string }[];
};

export const ARRIVAL: ArrivalStep[] = [
  {
    id: "arc",
    required: true,
    sources: [{ label: "Study in Korea, 체류 안내", url: "https://studyinkorea.go.kr/en/life/residenceAndStayInfo.do" }],
  },
  {
    id: "nhis",
    required: true,
    sources: [
      { label: "외국인 및 재외국민 건강보험 적용기준 (보건복지부 고시) 제4조", url: "https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=41" },
      { label: "NHIS, Health insurance for foreigners", url: "https://www.nhis.or.kr/nhis/policy/wbhada02410m01.do" },
      { label: "인하대 국제처, 국민건강보험", url: "https://internationalcenter.inha.ac.kr/internationalcenter/10011/subview.do" },
    ],
  },
  {
    id: "id",
    required: true,
    sources: [{ label: "보건복지부 보도자료 2024-05 (요양기관 본인확인)", url: "https://m.korea.kr/briefing/pressReleaseView.do?newsId=156631058" }],
  },
  {
    id: "pay",
    required: false,
    sources: [{ label: "NHIS, Health insurance for foreigners", url: "https://www.nhis.or.kr/nhis/policy/wbhada02410m01.do" }],
  },
  {
    id: "mmr",
    required: false,
    sources: [{ label: "질병관리청 예방접종도우미, MMR", url: "https://nip.kdca.go.kr/irhp/infm/goVcntInfo.do?menuLv=1&menuCd=1107" }],
  },
  {
    id: "trip",
    required: false,
    sources: [{ label: "외국인 및 재외국민 건강보험 적용기준 제4조", url: "https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=41" }],
  },
  {
    id: "allergy",
    required: false,
    to: ["info", "allergy"],
    sources: [{ label: "질병관리청 국가건강정보포털, 아나필락시스", url: "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6684" }],
  },
  {
    id: "places",
    required: false,
    to: ["places"],
    sources: [],
  },
];

export const ARRIVAL_IDS = ARRIVAL.map((s) => s.id);

export const arrivalTitle = (id: string) => ("arrival." + id + ".title") as MessageKey;
export const arrivalBody = (id: string) => ("arrival." + id + ".body") as MessageKey;
