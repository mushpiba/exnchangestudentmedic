import type { MessageKey } from "../i18n";

// HIRA 진료과목코드. 치과·한의과의 세부 과목은 지도에서 한 항목으로 묶는다.
const labels: Record<string, MessageKey> = {
  "01": "dept.JIM", "05": "dept.JOS", "10": "dept.JOG", "11": "dept.JPD", "13": "dept.JEN",
  "02": "dept.JNL", "03": "dept.JPY", "04": "dept.JGS", "06": "dept.JNS", "07": "dept.JCS",
  "08": "dept.JPS", "09": "dept.JAN", "12": "dept.JOP", "14": "dept.JDM", "15": "dept.JUR",
  "16": "hospital.radiology", "17": "dept.JRO", "18": "hospital.pathology", "19": "hospital.laboratory",
  "20": "past.tuberculosis", "21": "dept.JRM", "22": "hospital.nuclear", "23": "dept.JFM", "24": "dept.JEM",
  "25": "hospital.occupational", "26": "hospital.preventive",
};

export function departmentLabel(code: string): MessageKey | undefined {
  if (/^(49|5[0-9]|6[01])$/.test(code)) return "dept.JDT";
  if (/^8[0-9]$/.test(code)) return "dept.JKM";
  return labels[code];
}

export function hospitalDepartments(codes: string[] = []): MessageKey[] {
  return [...new Set(codes.map(departmentLabel).filter((key): key is MessageKey => !!key))];
}
