// 알레르기 카드(2026-12-07). 학생이 자기 언어로 고르면, 식당·약국·친구에게 보여 줄 한국어 카드가 된다.
// 목록 앞부분은 한국 식품 표시 의무 알레르기 유발물질(식품 등의 표시ㆍ광고에 관한 법률 시행규칙 별표2)이고,
// 뒷부분은 한국 표시 의무가 아니라서(참깨·들깨·아몬드·캐슈는 2028-01-01부터 의무) 카드에 꼭 따로 적어야 하는 것이다.
// 조사 → 별도 반박 검토를 거쳤다(medical-data-triple-check). 문장은 한국어 원문, 학생 언어 뜻은 i18n의 allergy.s.*.

export type Allergen = { id: string; ko: string; labelled: boolean };

export const ALLERGENS: Allergen[] = [
  { id: "egg", ko: "달걀(알류)", labelled: true },
  { id: "milk", ko: "우유", labelled: true },
  { id: "wheat", ko: "밀", labelled: true },
  { id: "soy", ko: "대두(콩)", labelled: true },
  { id: "peanut", ko: "땅콩", labelled: true },
  { id: "walnut", ko: "호두", labelled: true },
  { id: "pinenut", ko: "잣", labelled: true },
  { id: "buckwheat", ko: "메밀", labelled: true },
  { id: "shrimp", ko: "새우", labelled: true },
  { id: "crab", ko: "게", labelled: true },
  { id: "shellfish", ko: "조개류(굴·전복·홍합 포함)", labelled: true },
  { id: "squid", ko: "오징어", labelled: true },
  { id: "mackerel", ko: "고등어", labelled: true },
  { id: "pork", ko: "돼지고기", labelled: true },
  { id: "beef", ko: "쇠고기", labelled: true },
  { id: "chicken", ko: "닭고기", labelled: true },
  { id: "peach", ko: "복숭아", labelled: true },
  { id: "tomato", ko: "토마토", labelled: true },
  { id: "sulfite", ko: "아황산류", labelled: true },
  { id: "sesame", ko: "참깨(참기름 포함)", labelled: false },
  { id: "perilla", ko: "들깨(들기름 포함)", labelled: false },
  { id: "almond", ko: "아몬드", labelled: false },
  { id: "cashew", ko: "캐슈너트", labelled: false },
  { id: "treenut", ko: "그 밖의 견과류(피스타치오·헤이즐넛·마카다미아 등)", labelled: false },
  { id: "fish", ko: "모든 생선(멸치·연어·참치 등)", labelled: false },
  { id: "roe", ko: "생선알(명란·연어알 등)", labelled: false },
  { id: "mollusc", ko: "문어·낙지·주꾸미", labelled: false },
  { id: "kiwi", ko: "키위", labelled: false },
];

/** 카드의 한국어 문장. 순서대로 보인다. when이 있으면 그 설정일 때만. */
export const SENTENCES: { id: string; ko: string; when?: "severe" | "epi" | "pharmacy" | "food" }[] = [
  { id: "have", ko: "저는 식품 알레르기가 있습니다." },
  { id: "cannot", ko: "저는 아래 재료가 들어간 음식을 먹으면 안 됩니다." },
  { id: "tiny", ko: "아주 조금만 먹어도 위험할 수 있습니다.", when: "severe" },
  { id: "check", ko: "소스, 양념, 국물(육수), 기름까지 이 재료가 들어 있는지 확인해 주세요.", when: "food" },
  { id: "shared", ko: "이 재료를 조리한 도구나 기름을 같이 쓴 음식도 위험할 수 있습니다.", when: "severe" },
  { id: "without", ko: "이 재료를 빼고 만들어 주실 수 있나요?", when: "food" },
  { id: "medicine", ko: "첨가제까지 포함해서, 이 약에 제가 알레르기가 있는 성분이 들어 있는지 확인해 주시겠어요?", when: "pharmacy" },
  { id: "call", ko: "제가 알레르기 반응을 보이면 바로 119에 전화해 주세요." },
  { id: "epi", ko: "제 에피네프린 자가주사기를 허벅지 바깥쪽에 놓아 주세요.", when: "epi" },
  { id: "thanks", ko: "감사합니다." },
];

/** 약의 첨가제로 들어가는 이름. 식약처 '의약품 첨가제 사용상의 주의사항'에서 대두유(콩·땅콩 과민 시 투여 금지),
 *  카제인(우유 과민 시 투여 금지)을 확인했다. 유당은 우유 알레르기용 경고가 아니어서 약사에게 따로 묻게 한다. */
export const MEDICINE_NAMES: Record<string, string[]> = {
  milk: ["유당", "카제인"],
  soy: ["대두유", "대두 레시틴"],
  peanut: ["대두유"],
  egg: ["난황 레시틴"],
};

/** 한국 음식에서 잘 안 보이게 들어가는 곳. 검토에서 확인된 것만 둔다. */
export const HIDDEN: Record<string, string> = {
  shrimp: "김치·젓갈(새우젓)",
  fish: "김치·젓갈(멸치액젓)",
  soy: "간장·된장",
  wheat: "양조간장(대부분 밀이 들어감), 튀김, 면",
  sesame: "참기름",
  perilla: "들기름",
};

export const ALLERGY_SOURCES = [
  { label: "식품 등의 표시ㆍ광고에 관한 법률 시행규칙 별표2", url: "https://www.law.go.kr/법령/식품등의표시ㆍ광고에관한법률시행규칙" },
  { label: "식약처, 알레르기 유발물질 표시 대상 확대 (2026)", url: "https://mfds.go.kr/brd/m_99/view.do?seq=50539" },
  { label: "식약처, 식품 알레르기 안내 리플릿", url: "https://www.mfds.go.kr/brd/m_512/view.do?seq=31242" },
  { label: "질병관리청 국가건강정보포털, 아나필락시스", url: "https://health.kdca.go.kr/healthinfo/biz/health/gnrlzHealthInfo/gnrlzHealthInfo/gnrlzHealthInfoView.do?cntnts_sn=6684" },
  { label: "식약처, 의약품 첨가제 사용상의 주의사항", url: "https://nedrug.mfds.go.kr/resources/images/contents/attention.pdf" },
  { label: "질병관리청, 아나필락시스 응급처치법", url: "https://www.kdca.go.kr/bbs/kdca/49/246650/download.do" },
];
