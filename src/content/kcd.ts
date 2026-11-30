// 영문 제증명 작성 보조에서 고르는 흔한 외래 상병. 시제품용 목록이다.
// 코드와 영문명은 ICD-10(KCD가 따르는 국제 분류)의 흔한 표기를 옮겼다. KCD 8차 개정에서 세분류가 바뀐 코드가
// 있을 수 있으므로, 발급 전에 의사가 차트의 상병코드와 대조한다. 실제로는 통계청 KCD 파일 전체로 바꾸고
// 사용 조건을 확인한다(README '남은 일').
export type Kcd = { code: string; ko: string; en: string };

export const KCD_COMMON: Kcd[] = [
  { code: "J00", ko: "급성 비인두염[감기]", en: "Acute nasopharyngitis [common cold]" },
  { code: "J01.9", ko: "상세불명의 급성 부비동염", en: "Acute sinusitis, unspecified" },
  { code: "J02.9", ko: "상세불명의 급성 인두염", en: "Acute pharyngitis, unspecified" },
  { code: "J03.9", ko: "상세불명의 급성 편도염", en: "Acute tonsillitis, unspecified" },
  { code: "J06.9", ko: "상세불명의 급성 상기도감염", en: "Acute upper respiratory infection, unspecified" },
  { code: "J11.1", ko: "기타 호흡기 증상을 동반한 인플루엔자, 바이러스 미확인", en: "Influenza with other respiratory manifestations, virus not identified" },
  { code: "U07.1", ko: "코로나바이러스감염-19", en: "COVID-19, virus identified" },
  { code: "J20.9", ko: "상세불명의 급성 기관지염", en: "Acute bronchitis, unspecified" },
  { code: "J18.9", ko: "상세불명의 폐렴", en: "Pneumonia, unspecified" },
  { code: "J30.4", ko: "상세불명의 알레르기비염", en: "Allergic rhinitis, unspecified" },
  { code: "J45.9", ko: "상세불명의 천식", en: "Asthma, unspecified" },
  { code: "R05", ko: "기침", en: "Cough" },
  { code: "R50.9", ko: "상세불명의 발열", en: "Fever, unspecified" },
  { code: "H10.9", ko: "상세불명의 결막염", en: "Conjunctivitis, unspecified" },
  { code: "H00.0", ko: "눈꺼풀의 다래끼 및 기타 깊은 염증", en: "Hordeolum and other deep inflammation of eyelid" },
  { code: "H66.9", ko: "상세불명의 중이염", en: "Otitis media, unspecified" },
  { code: "H60.9", ko: "상세불명의 외이도염", en: "Otitis externa, unspecified" },
  { code: "K29.7", ko: "상세불명의 위염", en: "Gastritis, unspecified" },
  { code: "K21.9", ko: "식도염을 동반하지 않은 위-식도역류병", en: "Gastro-oesophageal reflux disease without oesophagitis" },
  { code: "K30", ko: "기능성 소화불량", en: "Functional dyspepsia" },
  { code: "A09.9", ko: "상세불명 기원의 위장염 및 결장염", en: "Gastroenteritis and colitis of unspecified origin" },
  { code: "K52.9", ko: "상세불명의 비감염성 위장염 및 결장염", en: "Noninfective gastroenteritis and colitis, unspecified" },
  { code: "R11", ko: "구역 및 구토", en: "Nausea and vomiting" },
  { code: "R10.4", ko: "기타 및 상세불명의 복통", en: "Other and unspecified abdominal pain" },
  { code: "K59.0", ko: "변비", en: "Constipation" },
  { code: "K58.9", ko: "설사를 동반하지 않은 과민대장증후군", en: "Irritable bowel syndrome without diarrhoea" },
  { code: "R51", ko: "두통", en: "Headache" },
  { code: "G43.9", ko: "상세불명의 편두통", en: "Migraine, unspecified" },
  { code: "R42", ko: "어지럼증 및 어지러움", en: "Dizziness and giddiness" },
  { code: "G47.0", ko: "수면의 시작 및 유지 장애[불면증]", en: "Disorders of initiating and maintaining sleep [insomnias]" },
  { code: "F41.9", ko: "상세불명의 불안장애", en: "Anxiety disorder, unspecified" },
  { code: "F32.9", ko: "상세불명의 우울에피소드", en: "Depressive episode, unspecified" },
  { code: "N39.0", ko: "부위가 명시되지 않은 요로감염", en: "Urinary tract infection, site not specified" },
  { code: "N30.0", ko: "급성 방광염", en: "Acute cystitis" },
  { code: "N94.6", ko: "상세불명의 월경통", en: "Dysmenorrhoea, unspecified" },
  { code: "L30.9", ko: "상세불명의 피부염", en: "Dermatitis, unspecified" },
  { code: "L20.9", ko: "상세불명의 아토피피부염", en: "Atopic dermatitis, unspecified" },
  { code: "L50.9", ko: "상세불명의 두드러기", en: "Urticaria, unspecified" },
  { code: "L70.0", ko: "보통 여드름", en: "Acne vulgaris" },
  { code: "B35.3", ko: "발백선[무좀]", en: "Tinea pedis" },
  { code: "B01.9", ko: "합병증이 없는 수두", en: "Varicella without complication" },
  { code: "T78.4", ko: "상세불명의 알레르기", en: "Allergy, unspecified" },
  { code: "M54.5", ko: "요통", en: "Low back pain" },
  { code: "M54.2", ko: "경부통", en: "Cervicalgia" },
  { code: "M79.1", ko: "근육통", en: "Myalgia" },
  { code: "M25.5", ko: "관절통", en: "Pain in joint" },
  { code: "S93.4", ko: "발목의 염좌 및 긴장", en: "Sprain and strain of ankle" },
  { code: "S63.5", ko: "손목의 염좌 및 긴장", en: "Sprain and strain of wrist" },
  { code: "T14.0", ko: "신체 부위가 명시되지 않은 표재성 손상", en: "Superficial injury of unspecified body region" },
  { code: "I10", ko: "본태성(원발성) 고혈압", en: "Essential (primary) hypertension" },
  { code: "E11.9", ko: "합병증을 동반하지 않은 2형 당뇨병", en: "Type 2 diabetes mellitus without complications" },
  { code: "E78.5", ko: "상세불명의 고지질혈증", en: "Hyperlipidaemia, unspecified" },
  { code: "K02.9", ko: "상세불명의 치아우식", en: "Dental caries, unspecified" },
  { code: "Z00.0", ko: "일반 의학적 검사", en: "General medical examination" },
  { code: "Z25.1", ko: "인플루엔자에 대한 예방접종의 필요", en: "Need for immunization against influenza" },
];

/** 코드·한국어·영어 어느 것으로 찾아도 된다. */
export function findKcd(q: string, list = KCD_COMMON): Kcd[] {
  const s = q.trim().toLowerCase().replace(/\s+/g, "");
  if (!s) return list;
  return list.filter((k) => (k.code + k.ko + k.en).toLowerCase().replace(/\s+/g, "").includes(s));
}
