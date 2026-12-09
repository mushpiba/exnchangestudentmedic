// Official insurer contacts listed by the General Insurance Association of Korea.
// https://consumer.knia.or.kr/consumer/mCenter/ga2.do
type Insurer = { id: string; ko: string; en: string; site: string; phone: string; coverage?: string; documents?: string; claims?: string };
export const INSURERS: Insurer[] = [
  { id: "db", ko: "DB손해보험", en: "DB Insurance", site: "https://www.idbins.com", phone: "1588-0100",
    documents: "https://www.idbins.com/pc/bizxpress/ct/dc/FWCUSV1300.shtm" },
  { id: "kb", ko: "KB손해보험", en: "KB Insurance", site: "https://www.kbinsure.co.kr", phone: "1544-0114" },
  { id: "meritz", ko: "메리츠화재", en: "Meritz Fire & Marine", site: "https://www.meritzfire.com", phone: "1566-7711" },
  { id: "samsung", ko: "삼성화재", en: "Samsung Fire & Marine", site: "https://www.samsungfire.com", phone: "1588-5114" },
  { id: "hyundai", ko: "현대해상", en: "Hyundai Marine & Fire", site: "https://www.hi.co.kr", phone: "1588-5656",
    coverage: "https://www.hi.co.kr/serviceAction.do?menuId=101010",
    documents: "https://www.hi.co.kr/serviceAction.do?menuId=100631",
    claims: "https://www.hi.co.kr/serviceAction.do?menuId=100411" },
];

export const INSURER_DIRECTORY = "https://consumer.knia.or.kr/consumer/mCenter/ga2.do";
