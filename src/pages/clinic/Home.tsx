// 병·의원 첫 화면. 외국어 환자가 의원을 지나가는 순서(접수 → 진료·검사 → 수납·서류 → 귀가)대로 도구를 놓고,
// 그 밖에 한 번 해 두면 되는 준비와 다달이 보는 리포트를 아래에 둔다.
// 모양은 2026-11-30 /design-compare의 tastev2 안: 네 자리를 번호 매긴 한 줄 길로 잇고, '준비와 유지'는 점선 아래에.
// 14가지 도구의 출처: 사업계획서 작업의 '의원이 외국어 환자를 받을 수 있게 하는 방법 — 세 쪽 합본'(2026-11-25).
import type { ReactNode } from "react";
import {
  ArrowRight,
  BellRing,
  BookOpen,
  ChartColumn,
  ClipboardCheck,
  FileText,
  GraduationCap,
  House,
  MapPin,
  PenLine,
  UserRound,
  Users,
  Pill,
  QrCode,
  Settings,
  Signpost,
  Stethoscope,
  Syringe,
  Volume2,
} from "lucide-react";
import { href } from "../../app/router";
import { nativeName } from "../../i18n/locales";
import { READY_COUNT } from "../../content/ready";
import { readReadyDone, useClinic } from "../../clinic/profile";

type Tool = { to: string[]; icon: ReactNode; title: string; note: string };

const GROUPS: { title: string; tools: Tool[] }[] = [
  {
    title: "접수대",
    tools: [
      { to: ["clinic", "patients"], icon: <Users />, title: "오늘 온 환자", note: "QR로 답을 보낸 환자가 온 순서대로 쌓입니다. 누르면 한국어 답을 보고, 휴대폰으로 호출·질문·서류를 보냅니다." },
      { to: ["clinic", "sheet"], icon: <QrCode />, title: "접수 질문지", note: "우리 의원이 묻는 것을 골라 QR로. 환자는 자기 언어로 답하고 직원은 한국어로 봅니다." },
      { to: ["clinic", "sheet", "checkup"], icon: <Stethoscope />, title: "국가건강검진 문진", note: "병력·가족력·생활습관을 환자 언어로 먼저 받아 공단 문진표에 옮겨 적습니다." },
      { to: ["clinic", "sheet", "vaccine"], icon: <Syringe />, title: "예방접종 예진", note: "예진표의 공통 질문과 접종 뒤 대기 안내." },
      { to: ["clinic", "call"], icon: <BellRing />, title: "다국어 대기 호출", note: "목록에 없는 환자는 번호를 환자 언어로 화면에 띄우고 읽어 줍니다. 목록의 환자는 '오늘 온 환자'에서 바로 호출하세요." },
    ],
  },
  {
    title: "진료·검사실",
    tools: [
      { to: ["clinic", "voice"], icon: <Volume2 />, title: "검사·처치실 음성 보드", note: "‘숨 참으세요’, ‘주먹 쥐세요’를 한 번 눌러 환자 언어로 들려줍니다." },
      { to: ["clinic", "meds"], icon: <Pill />, title: "고향 약 성분 보기", note: "환자가 고향에서 먹던 약의 성분을 한국어로. 대체 처방은 추천하지 않습니다." },
    ],
  },
  {
    title: "수납·서류",
    tools: [
      { to: ["clinic", "consent"], icon: <PenLine />, title: "비급여 사전 고지·동의서", note: "비급여 항목과 금액을 환자 언어로 보여 주고 서명을 받습니다(의료법 제45조)." },
      { to: ["clinic", "cert"], icon: <FileText />, title: "영문 제증명 작성 보조", note: "상병코드와 날짜를 고르면 영문 진단서·진료확인서 서식이 나옵니다." },
    ],
  },
  {
    title: "귀가",
    tools: [
      { to: ["clinic", "homecare"], icon: <House />, title: "귀가·복약 안내와 약국 카드", note: "복약 안내를 환자 휴대폰으로 넘기고, 어느 약국에서든 보여 줄 카드를 함께 줍니다." },
    ],
  },
  {
    title: "준비와 유지",
    tools: [
      { to: ["clinic", "account"], icon: <UserRound />, title: "의원 계정", note: "계정이 있어야 환자 답이 목록에 쌓입니다. 로그인, 환자 정보 처리 조건, 계정 QR 주소." },
      { to: ["clinic", "kit"], icon: <Signpost />, title: "원내 표식 키트", note: "접수대 QR 안내문, 응대 수준 세 단계 표식, 방향 표지, 전화 통역 카드를 인쇄합니다." },
      { to: ["clinic", "ready"], icon: <ClipboardCheck />, title: "받을 수 있는 상태 점검", note: `한 장씩 넘기며 ${READY_COUNT}가지를 확인합니다.` },
      { to: ["clinic", "guide"], icon: <BookOpen />, title: "외국인 환자 행정 안내", note: "여권만 가져온 환자, 자격 조회, 이름 표기, 유치등록이 필요한지 1분 자가진단." },
      { to: ["clinic", "training"], icon: <GraduationCap />, title: "새 직원 10분 교육", note: "상황 문제 다섯 개와 접수대에 붙일 요약표." },
      { to: ["clinic", "listing"], icon: <MapPin />, title: "구글·네이버 다국어 등록", note: "지도에 올릴 다국어 소개문과 등록 순서. 맡기실 때 쓰는 신청서도 있습니다." },
      { to: ["clinic", "report"], icon: <ChartColumn />, title: "월간 준비 상태 리포트", note: "응대 언어, 인쇄물·질문지·교육 날짜, 다음 달 할 일. 환자 수는 담지 않습니다." },
    ],
  },
];

export function ClinicHome() {
  const clinic = useClinic();
  const ready = readReadyDone().length;
  const set = Boolean(clinic.setupAt);
  const path = GROUPS.slice(0, -1);
  const upkeep = GROUPS[GROUPS.length - 1];
  const tiles = (tools: Tool[]) => (
    <ul className="clinic-tiles">
      {tools.map((tool) => (
        <li key={tool.to.join("/")}>
          <a className="clinic-tile" href={href(...tool.to)}>
            <span className="clinic-tile-icon" aria-hidden>
              {tool.icon}
            </span>
            <span>
              <strong>{tool.title}</strong>
              <small>{tool.note}</small>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="clinic clinic-home">
      <h1>{clinic.name ? clinic.name : "병·의원용 NARU"}</h1>
      <p className="muted">
        외국인 환자가 와도 접수에서 수납까지 막히지 않도록 돕습니다. 환자는 자기 언어로 읽고 답하고, 직원은 한국어로
        봅니다.
      </p>

      {set ? (
        <div className="clinic-status">
          <div>
            <small>직원이 말하는 언어</small>
            <strong>{clinic.speaks.length ? clinic.speaks.map(nativeName).join(", ") : "없음 · 화면과 전화로"}</strong>
          </div>
          <div>
            <small>접수 질문지</small>
            <strong>{clinic.sheetAt || "아직"}</strong>
          </div>
          <div>
            <small>점검</small>
            <strong>
              {ready} / {READY_COUNT}
            </strong>
          </div>
          <div>
            <small>교육한 직원</small>
            <strong>{clinic.trained.length}명</strong>
          </div>
          <a className="clinic-status-edit" href={href("clinic", "start")}>
            <Settings size={20} aria-hidden /> 설정 고치기
          </a>
        </div>
      ) : (
        <a className="clinic-setup" href={href("clinic", "start")}>
          <span>
            <strong>처음이면 여기부터 · 5분</strong>
            <small>우리 의원 이름과 직원이 말할 수 있는 언어를 정하면, 질문지와 인쇄물이 거기에 맞춰집니다.</small>
          </span>
          <ArrowRight className="flip" size={20} aria-hidden />
          {/* 첫 설정이 일곱 장(Start.tsx)이라는 것을 미리 보여 주는 점. 읽는 글은 아니다. */}
          <span className="clinic-setup-dots" aria-hidden>
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i} />
            ))}
          </span>
        </a>
      )}

      <div className="clinic-path">
        {path.map((group, i) => (
          <section className="clinic-group" key={group.title} aria-labelledby={"clinic-group-" + i}>
            <h2 id={"clinic-group-" + i}>
              <span className="clinic-node" aria-hidden>
                {i + 1}
              </span>
              {group.title}
            </h2>
            {tiles(group.tools)}
          </section>
        ))}
      </div>
      <section className="clinic-upkeep" aria-labelledby="clinic-upkeep">
        <h2 id="clinic-upkeep">
          <Settings aria-hidden />
          {upkeep.title}
        </h2>
        {tiles(upkeep.tools)}
      </section>

      <p className="muted clinic-note">
        설치는 없습니다. 계정 없이 쓰면 의원 설정은 이 기기에만 남고 환자의 답은 화면을 닫으면 사라집니다. 계정이 있으면
        환자가 동의하고 보낸 답이 목록에 {90}일 동안 남았다가 지워집니다.
      </p>
    </div>
  );
}
