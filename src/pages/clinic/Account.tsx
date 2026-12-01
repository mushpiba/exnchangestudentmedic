// 의원 계정. 계정이 있어야 환자가 QR로 보낸 답이 '오늘 온 환자' 목록에 쌓이고, 의원이 환자 휴대폰으로 보낼 수 있다.
// 로그인은 메일로 받은 6자리 코드다(결정 32). 처음 쓰는 이메일이면 그대로 가입된다. 코드 메일은 Supabase의
// 사용자 SMTP로 보낸다 — 기본 메일은 템플릿에 코드를 넣을 수 없다. 접수대 PC는 한 번 로그인해 두면 유지된다.
// 처음에는 환자 정보 처리 조건을 한 장씩 읽고 동의해야 계정이 만들어진다.
import { useState } from "react";
import { Check, LogOut, QrCode, Users } from "lucide-react";
import { href } from "../../app/router";
import { useAccount, syncClinic } from "../../clinic/account";
import { useClinic, appBase } from "../../clinic/profile";
import { KEEP_DAYS } from "../../clinic/server";
import { Steps, type Step } from "../../clinic/Steps";

function SignIn({ onDone }: { onDone: () => void }) {
  const { server } = useAccount();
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
          <button type="button" className="primary" disabled={busy || code.length < 6} onClick={() => run(async () => (await server!.verify(email.trim(), code), onDone()))}>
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

const AGREE: { title: string; lead: string; points: string[] }[] = [
  {
    title: "NARU가 맡아 두는 것",
    lead: "환자가 QR 질문지에 답하고 '이 의원에 보내기'에 동의하면, 아래가 이 의원 계정으로 들어옵니다.",
    points: [
      "환자의 이름, 쓰는 언어, 질문지의 답(건강 상태 포함)",
      "의원이 환자 휴대폰으로 보낸 것과 환자의 답, 진료비 확인서 서명",
      "환자 정보의 주인(개인정보처리자)은 이 의원이고, NARU는 의원의 위탁을 받아 보관·전달만 합니다",
    ],
  },
  {
    title: "직원만 보세요",
    lead: "환자 목록은 건강 정보입니다. 접수·진료에 필요한 직원만 보도록 해 주세요.",
    points: [
      "계정 이메일과 비밀번호를 직원 밖으로 알리지 마세요",
      "여러 사람이 쓰는 PC라면 일이 끝나면 로그아웃하세요",
      "누가 언제 환자 기록을 열고 보냈는지 기록이 남습니다(접속기록)",
    ],
  },
  {
    title: `${KEEP_DAYS}일 뒤 지워집니다`,
    lead: "NARU의 환자 목록은 진료기록이 아닙니다. 남겨야 하는 것은 의원 차트로 옮기세요.",
    points: [
      `방문 기록(답·메시지·서명)은 ${KEEP_DAYS}일이 지나면 자동으로 지워집니다`,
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

function Agree({ onDone }: { onDone: () => void }) {
  const { server, clinic: row } = useAccount();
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
      lead: "동의하면 의원 계정이 만들어지고, 이 기기의 의원 설정과 접수 질문지가 계정에 올라갑니다.",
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
    <Steps
      steps={steps}
      doneLabel="동의하고 시작"
      onDone={async () => {
        if (!server) return;
        try {
          await syncClinic(server, device, row, true);
          onDone();
        } catch (e) {
          setError("저장하지 못했습니다: " + String((e as Error).message));
        }
      }}
    />
  );
}

export function ClinicAccount() {
  const account = useAccount();
  const device = useClinic();
  const [synced, setSynced] = useState("");
  const { server, session, clinic, ready, live, refresh } = account;
  if (!ready || !server) return <p className="muted">불러오는 중…</p>;

  if (live && !session)
    return (
      <div className="clinic">
        <h1>의원 계정</h1>
        <p className="muted">
          계정이 있으면 환자가 QR로 보낸 답이 '오늘 온 환자' 목록에 쌓이고, 목록에서 환자 휴대폰으로 호출·질문·서류를 보낼
          수 있습니다.
        </p>
        <SignIn onDone={refresh} />
      </div>
    );

  if (!clinic?.agreedAt)
    return (
      <div className="clinic">
        {!live && (
          <p className="account-note">
            검토 모드입니다. 서버 없이 이 브라우저 안에서만 동작합니다 — 같은 기기의 다른 탭에서 환자 화면을 열어 시험할 수
            있습니다.
          </p>
        )}
        <Agree onDone={refresh} />
      </div>
    );

  const qr = appBase() + href("c", clinic.code);
  return (
    <div className="clinic">
      <h1>의원 계정</h1>
      <section className="account-card">
        <p>
          <strong>{clinic.name || device.name || "이름 없는 의원"}</strong>
          <br />
          <span className="muted">{live ? session?.email : "검토 모드 · 이 기기"}</span>
        </p>
        <p className="muted small">환자 정보 처리 조건에 {new Date(clinic.agreedAt).toLocaleDateString("ko-KR")}에 동의했습니다.</p>
        <p className="clinic-url">
          <QrCode size={14} aria-hidden /> {qr}
        </p>
        <p className="muted small">
          계정의 접수 질문지 QR입니다. 질문지를 고쳐도 이 주소는 그대로라 다시 인쇄하지 않아도 됩니다.
        </p>
        <div className="row">
          <a className="button primary" href={href("clinic", "patients")}>
            <Users size={18} aria-hidden /> 오늘 온 환자
          </a>
          <button
            type="button"
            onClick={async () => {
              await syncClinic(server, device, clinic, false);
              await refresh();
              setSynced("이 기기의 설정과 질문지를 계정에 올렸습니다.");
            }}
          >
            설정·질문지 계정에 올리기
          </button>
          {live && (
            <button type="button" onClick={() => server.signOut().then(refresh)}>
              <LogOut size={18} aria-hidden /> 로그아웃
            </button>
          )}
        </div>
        {synced && (
          <p className="account-note" role="status">
            {synced}
          </p>
        )}
      </section>
    </div>
  );
}
