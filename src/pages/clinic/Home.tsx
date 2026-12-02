// 병·의원 첫 화면(로그인한 뒤). 오늘 온 환자 목록이 곧 첫 화면이다(2026-12-01).
// 환자는 접수대 QR을 찍고 이름·동의로 등록하면 여기에 올라오고, 의원은 환자를 눌러 그 환자에게 필요한 것
// (질문, 검사·처치 안내, 검진·예진 양식, 비급여 동의서, 귀가 안내, 영문 서류)을 그때그때 보낸다.
// 그래서 예전 첫 화면의 도구 목록은 여기에 두지 않는다:
//   - 환자에게 보내는 것은 환자 한 명 화면(Patients.tsx)으로
//   - 준비·교육·지도 등록 같은 것은 '설정과 준비'(Account.tsx)로
//   - QR로 등록하지 않은 환자에게 이 기기 화면으로 보여 주는 도구는 아래 '목록에 없는 환자'로
import { BellRing, FileText, House, PenLine, QrCode, Settings, Volume2 } from "lucide-react";
import { href } from "../../app/router";
import { useAccount } from "../../clinic/account";
import { useClinic } from "../../clinic/profile";
import { seoulDay } from "../../clinic/server";
import { DayList } from "./Patients";
import { closedOn, koDay } from "./Closed";

const UNLISTED = [
  { to: "call", icon: BellRing, title: "번호로 부르기" },
  { to: "voice", icon: Volume2, title: "검사·처치실 음성 보드" },
  { to: "consent", icon: PenLine, title: "비급여 동의서" },
  { to: "homecare", icon: House, title: "귀가·복약 안내" },
  { to: "cert", icon: FileText, title: "영문 제증명" },
];

export function ClinicHome() {
  const { server, clinic: row } = useAccount();
  const c = useClinic();
  if (!server || !row) return <p className="muted">불러오는 중…</p>;
  return (
    <div className="clinic clinic-home">
      <div className="home-head">
        <h1>{row.name || c.name || "병·의원용 NARU"}</h1>
        <nav className="home-actions" aria-label="의원">
          <a className="button" href={href("clinic", "sheet")}>
            <QrCode size={18} aria-hidden /> QR·기본 질문지
          </a>
          <a className="button" href={href("clinic", "settings")}>
            <Settings size={18} aria-hidden /> 설정과 준비
          </a>
        </nav>
      </div>

      {closedOn(c) && (
        <p className="account-note">
          {koDay(c.closedUntil)}까지 휴진으로 표시 중입니다. 환자 지도에 '휴진'이 보입니다. <a href={href("clinic", "closed")}>바꾸기</a>
        </p>
      )}

      {!row.sheet && (
        <p className="account-note">
          기본 질문지를 아직 만들지 않았습니다. 지금은 QR을 찍은 환자가 이름만 등록됩니다.{" "}
          <a href={href("clinic", "sheet")}>기본 질문지 만들기</a>
        </p>
      )}

      <DayList server={server} day={seoulDay()} heading="h2" />

      <section className="unlisted" aria-labelledby="unlisted-title">
        <h2 id="unlisted-title">목록에 없는 환자</h2>
        <p className="muted small">QR로 등록하지 않았거나 휴대폰이 없는 환자에게는 이 기기 화면으로 보여 주세요.</p>
        <div className="unlisted-tools">
          {UNLISTED.map((u) => (
            <a key={u.to} className="button quiet" href={href("clinic", u.to)}>
              <u.icon size={18} aria-hidden /> {u.title}
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
