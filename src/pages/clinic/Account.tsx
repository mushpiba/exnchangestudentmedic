// 의원 계정과 '설정과 준비'. 병·의원 화면은 로그인해야 쓴다(2026-12-01) — 처음 화면은 로그인이고, 그다음 환자 정보
// 처리 조건 동의, 의원 첫 설정, 기본 질문지 순서다(App.tsx의 ClinicShell이 순서를 지킨다).
// 로그인은 메일로 받은 6자리 코드다(결정 32). 처음 쓰는 이메일이면 그대로 가입된다. 코드 메일은 Supabase의
// 사용자 SMTP로 보낸다 — 기본 메일은 템플릿에 코드를 넣을 수 없다. 접수대 PC는 한 번 로그인해 두면 유지된다.
// 환자와 직접 상관없는 도구(표식 키트, 점검, 교육, 행정 안내, 지도 등록, 리포트)는 첫 화면에 두지 않고 '설정과 준비'에 모았다.
import { useState, type ReactNode } from "react";
import {
  BookOpen,
  CalendarOff,
  ChartColumn,
  Check,
  ClipboardCheck,
  GraduationCap,
  LogOut,
  MapPin,
  QrCode,
  Settings,
  Signpost,
} from "lucide-react";
import { href } from "../../app/router";
import { createClinic, useAccount } from "../../clinic/account";
import { appBase, readReadyDone, useClinic } from "../../clinic/profile";
import { KEEP_DAYS } from "../../clinic/server";
import { endClinicTest, startClinicTest } from "../../clinic/testSeed";
import { closedOn, koDay } from "./Closed";
import { Steps, type Step } from "../../clinic/Steps";
import { nativeName } from "../../i18n/locales";
import { READY_COUNT } from "../../content/ready";

function SignIn() {
  const { server, refresh } = useAccount();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setNote("");
    try {
      await fn();
    } catch (e) {
      const m = String((e as Error).message);
      setNote(
        /expired|invalid/i.test(m)
          ? "코드가 맞지 않거나 시간이 지났습니다. 코드를 다시 받으세요."
          : /rate|seconds/i.test(m)
            ? "조금 뒤에 다시 받으세요. 코드 메일은 짧은 시간에 여러 번 보낼 수 없습니다."
            : "되지 않았습니다: " + m,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="account-card">
      <label className="field">
        <span>의원 이메일</span>
        <input type="email" autoComplete="email" value={email} disabled={sent} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {sent && (
        <label className="field">
          <span>메일로 받은 코드</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
          />
        </label>
      )}
      {note && (
        <p className="account-note" role="status">
          {note}
        </p>
      )}
      {sent ? (
        <div className="row">
          <button type="button" className="primary" disabled={busy || code.length < 6} onClick={() => run(async () => (await server!.verify(email.trim(), code), await refresh()))}>
            로그인
          </button>
          <button type="button" disabled={busy} onClick={() => (setSent(false), setCode(""))}>
            이메일 다시 쓰기
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="primary"
          disabled={busy || !server || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())}
          onClick={() => run(async () => (await server!.sendCode(email.trim()), setSent(true), setNote("코드를 보냈습니다. 메일함(스팸함 포함)을 확인하세요.")))}
        >
          코드 받기
        </button>
      )}
      <p className="muted small">
        접수 직원이 함께 쓰는 의원 이메일 하나로 들어오세요. 처음 쓰는 이메일이면 그대로 가입됩니다. 접수대 PC는 로그인해
        두면 계속 유지됩니다. 여러 사람이 쓰는 PC라면 일이 끝나면 로그아웃하세요.
      </p>
    </section>
  );
}

/** 로그인하지 않았을 때의 병·의원 첫 화면. */
export function SignInPage() {
  return (
    <div className="clinic">
      <h1>병·의원용 NARU</h1>
      <p className="muted">
        외국인 환자가 접수대 QR을 찍고 등록하면 '오늘 온 환자' 목록에 올라옵니다. 목록에서 환자 휴대폰으로 호출·질문·검사
        안내·서류를 환자 언어로 보냅니다. 의원 이메일로 들어오세요.
      </p>
      <SignIn />
      {/* 테스트 단계 전용(2026-12-02): 로그인하지 않고 견본 데이터가 든 테스트 의원으로 들어간다. 공개 출시 때 지운다. */}
      <section className="test-entry">
        <button type="button" className="test-button" onClick={startClinicTest}>
          테스트 계정으로 들어가기
        </button>
        <p className="muted small">
          테스트용입니다. 로그인하지 않고 견본 환자 세 명이 있는 테스트 의원으로 들어갑니다. 이 브라우저 안에서만 동작하고 서버에는
          아무것도 보내지 않습니다. 환자 화면은 같은 기기의 다른 탭에서 의원 QR 주소를 열어 시험합니다.
        </p>
      </section>
    </div>
  );
}

const AGREE: { title: string; lead: string; points: string[] }[] = [
  {
    title: "NARU가 맡아 두는 것",
    lead: "환자가 접수대 QR을 찍고 동의해 등록하면, 아래가 이 의원 계정으로 들어옵니다.",
    points: [
      "환자의 이름, 쓰는 언어, 질문지의 답(건강 상태 포함), 환자가 보낸 약 사진",
      "의원이 환자 휴대폰으로 보낸 것과 환자의 답, 진료비 확인서 서명",
      "환자 정보의 주인(개인정보처리자)은 이 의원이고, NARU는 의원의 위탁을 받아 보관·전달만 합니다",
    ],
  },
  {
    title: "직원만 보세요",
    lead: "환자 목록은 건강 정보입니다. 접수·진료에 필요한 직원만 보도록 해 주세요.",
    points: [
      "계정 이메일과 메일함을 직원 밖으로 열어 두지 마세요",
      "여러 사람이 쓰는 PC라면 일이 끝나면 로그아웃하세요",
      "누가 언제 환자 기록을 열고 보냈는지 기록이 남습니다(접속기록)",
    ],
  },
  {
    title: `${KEEP_DAYS}일 뒤 지워집니다`,
    lead: "NARU의 환자 목록은 진료기록이 아닙니다. 남겨야 하는 것은 의원 차트로 옮기세요.",
    points: [
      `방문 기록(답·메시지·서명·약 사진)은 ${KEEP_DAYS}일이 지나면 자동으로 지워집니다`,
      "비급여 확인서처럼 보관해야 하는 서류는 인쇄하거나 차트에 옮기세요",
      "환자가 휴대폰에서 '내 기록 지우기'를 누르면 이 목록에서도 바로 사라집니다",
    ],
  },
  {
    title: "환자 수를 영업에 쓰지 않습니다",
    lead: "목록과 달력은 이 의원이 언제 누가 왔고 무엇을 물었는지 찾아보라고 있는 것입니다.",
    points: [
      "의원별 환자 수는 이 의원 화면에만 보이고, NARU의 리포트·계약·홍보에는 쓰지 않습니다",
      "NARU는 환자를 소개하거나 진료 건수에 따라 돈을 받지 않습니다",
    ],
  },
];

/** 로그인했지만 아직 의원 계정이 없을 때: 처리 조건을 한 장씩 읽고 동의하면 계정이 만들어진다. */
export function AgreePage() {
  const { server, live, test, refresh } = useAccount();
  const device = useClinic();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");
  const steps: Step[] = [
    ...AGREE.map((a) => ({
      title: a.title,
      lead: a.lead,
      body: (
        <ul className="steps-points">
          {a.points.map((p) => (
            <li key={p}>
              <Check size={18} aria-hidden />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      ),
    })),
    {
      title: "위 내용에 동의하나요?",
      lead: "동의하면 의원 계정이 만들어지고, 이어서 의원 이름과 응대 언어를 정합니다.",
      canNext: checked,
      body: (
        <>
          <label className="consent-check">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>환자 정보 처리 조건(위 네 가지)을 읽었고 동의합니다.</span>
          </label>
          {error && (
            <p className="account-note" role="alert">
              {error}
            </p>
          )}
        </>
      ),
    },
  ];
  return (
    <div className="clinic">
      {test ? (
        <p className="account-note">테스트 계정입니다. 동의해도 이 브라우저 안에만 저장되고 서버에는 아무것도 가지 않습니다.</p>
      ) : !live && (
        <p className="account-note">
          검토 모드입니다. 서버 없이 이 브라우저 안에서만 동작합니다 — 같은 기기의 다른 탭에서 환자 화면을 열어 시험할 수
          있습니다.
        </p>
      )}
      <Steps
        exit={null}
        steps={steps}
        doneLabel="동의하고 시작"
        onDone={async () => {
          if (!server) return;
          try {
            await createClinic(server, device);
            await refresh();
          } catch (e) {
            setError("저장하지 못했습니다: " + String((e as Error).message));
          }
        }}
      />
    </div>
  );
}

type Tool = { to: string[]; icon: ReactNode; title: string; note: string };

function Tiles({ tools }: { tools: Tool[] }) {
  return (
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
}

/** #/clinic/settings: 계정, 우리 의원, NARU에 맡기기, 준비와 교육. */
export function ClinicSettings() {
  const { server, session, clinic: row, live, test, refresh } = useAccount();
  const c = useClinic();
  const ready = readReadyDone().length;
  if (!row || !server) return <p className="muted">불러오는 중…</p>;
  const qr = appBase() + href("c", row.code);
  const listing = row.listingAt
    ? `${new Date(row.listingAt).toLocaleDateString("ko-KR")}에 NARU에 맡겼습니다${row.listingStatus === "done" ? " · 등록 끝남" : row.listingStatus === "doing" ? " · 진행 중" : ""}.`
    : "지도에 올릴 다국어 소개문을 만들고, 직접 올리거나 NARU에 맡깁니다.";
  return (
    <div className="clinic clinic-settings">
      <h1>설정과 준비</h1>

      <div className="clinic-status">
        <div>
          <small>직원이 말하는 언어</small>
          <strong>{c.speaks.length ? c.speaks.map(nativeName).join(", ") : "없음 · 화면과 전화로"}</strong>
        </div>
        <div>
          <small>기본 질문지</small>
          <strong>{c.sheetAt || "아직"}</strong>
        </div>
        <div>
          <small>점검</small>
          <strong>
            {ready} / {READY_COUNT}
          </strong>
        </div>
        <div>
          <small>교육한 직원(이 기기)</small>
          <strong>{c.trained.length}명</strong>
        </div>
      </div>

      <section className="settings-group">
        <h2>우리 의원</h2>
        <Tiles
          tools={[
            { to: ["clinic", "start"], icon: <Settings />, title: "의원 정보 고치기", note: "이름, 진료과, 직원이 말하는 언어, 전화 통역. 고치면 계정에도 저장됩니다." },
            { to: ["clinic", "sheet"], icon: <QrCode />, title: "QR과 기본 질문지", note: "QR을 찍고 등록한 환자에게 맨 먼저 가는 질문. 고쳐도 QR은 그대로입니다." },
            { to: ["clinic", "kit"], icon: <Signpost />, title: "원내 표식 키트", note: "접수대 QR 안내문, 응대 수준 표식, 방향 표지, 전화 통역 카드를 인쇄합니다." },
            {
              to: ["clinic", "closed"],
              icon: <CalendarOff />,
              title: "임시 휴진",
              note: closedOn(c) ? `${koDay(c.closedUntil)}까지 휴진으로 표시 중입니다.` : "휴진하는 날을 켜면 환자 지도의 우리 의원 자리에 '휴진'이 보입니다.",
            },
          ]}
        />
      </section>

      <section className="settings-group">
        <h2>NARU에 맡기기</h2>
        <Tiles tools={[{ to: ["clinic", "listing"], icon: <MapPin />, title: "구글·네이버 다국어 등록", note: listing }]} />
      </section>

      <section className="settings-group">
        <h2>준비와 교육</h2>
        <Tiles
          tools={[
            { to: ["clinic", "ready"], icon: <ClipboardCheck />, title: "받을 수 있는 상태 점검", note: `한 장씩 넘기며 ${READY_COUNT}가지를 확인합니다.` },
            { to: ["clinic", "training"], icon: <GraduationCap />, title: "새 직원 10분 교육", note: "상황 문제 다섯 개와 접수대에 붙일 요약표." },
            { to: ["clinic", "guide"], icon: <BookOpen />, title: "외국인 환자 행정 안내", note: "여권만 가져온 환자, 자격 조회, 이름 표기, 유치등록이 필요한지 1분 자가진단." },
            { to: ["clinic", "report"], icon: <ChartColumn />, title: "월간 준비 상태 리포트", note: "응대 언어, 인쇄물·질문지·교육 날짜, 다음 달 할 일. 환자 수는 담지 않습니다." },
          ]}
        />
      </section>

      <section className="settings-group">
        <h2>계정</h2>
        <div className="account-card">
          <p>
            <strong>{row.name || c.name || "이름 없는 의원"}</strong>
            <br />
            <span className="muted">{session?.email}</span>
          </p>
          {row.agreedAt && <p className="muted small">환자 정보 처리 조건에 {new Date(row.agreedAt).toLocaleDateString("ko-KR")}에 동의했습니다.</p>}
          <p className="clinic-url">
            <QrCode size={14} aria-hidden /> {qr}
          </p>
          <p className="muted small">의원 설정·질문지·점검은 계정에 저장되어 다른 기기에서 로그인해도 같습니다. 교육한 직원 이름만 이 기기에 남습니다.</p>
          {live && (
            <button type="button" onClick={() => server.signOut().then(refresh)}>
              <LogOut size={18} aria-hidden /> 로그아웃
            </button>
          )}
          {test && (
            <button type="button" className="test-button" onClick={endClinicTest}>
              <LogOut size={18} aria-hidden /> 테스트 끝내기
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
