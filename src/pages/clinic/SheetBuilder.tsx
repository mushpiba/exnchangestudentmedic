// QR과 기본 질문지. 기본 질문지는 접수대 QR을 찍고 등록한 환자에게 맨 먼저 가는 질문이다(2026-12-01).
// 접수·증상·약 알레르기 세 묶음만 고른다(DESK_GROUPS의 basic). 진료 안내·검사·수납·복약·검진·예진은 의원이
// 환자 목록에서 그 환자에게 그때그때 보낸다 — 예전에는 이것까지 QR 질문지에 한꺼번에 넣었다.
// 묶음을 한 화면에 하나씩 넘기며 켜고 끄고, '이렇게 보입니다' 요약에서는 묶음마다 연필로 그 묶음만 다시 고친다.
// 문구를 고친 줄은 미리 검수한 번역이 없으므로 직접 적은 줄(기계 번역)로 옮겨 간다.
// 질문지는 의원 계정에 저장되고, QR에는 계정 코드만 들어 있어 질문지를 고쳐도 QR을 다시 인쇄하지 않는다.
import { useEffect, useMemo, useState } from "react";
import { Check, Copy, FileQuestion, Link as LinkIcon, Pencil, Printer } from "lucide-react";
import QRCode from "qrcode";
import { KO } from "../../i18n";
import { href } from "../../app/router";
import {
  BASIC_LINES,
  DESK_DEFAULT,
  DESK_GROUPS,
  DESK_LINES,
  OWN_LEN,
  OWN_MAX,
  type OwnLine,
  deskIndex,
  encodeOwn,
  encodeSheet,
} from "../../content/desk";
import { appBase, saveClinic, today, useClinic } from "../../clinic/profile";
import { pushSheet, useAccount } from "../../clinic/account";
import { Steps, type Step } from "../../clinic/Steps";

const groups = DESK_GROUPS.filter((g) => g.basic);
/** 예전에 고른 줄 가운데 기본 질문지에 남는 것. */
const basicOnly = (picked: number[]) => picked.filter((i) => BASIC_LINES.has(i));

/** 계정이 있으면 질문지가 서버에 있어 주소 길이와 상관없으므로 직접 적는 줄을 더 둔다. */
const OWN_MAX_ACCOUNT = 10;
const pad = (rows: OwnLine[], max: number) =>
  [...rows, ...Array.from({ length: max }, () => ({ kind: "ask" as const, ko: "" }))].slice(0, Math.max(max, rows.length));

export function ClinicSheet() {
  const clinic = useClinic();
  const account = useAccount();
  const ownMax = account.active ? OWN_MAX_ACCOUNT : OWN_MAX;
  const [picked, setPicked] = useState<number[]>(() => basicOnly(clinic.sheet?.picked ?? DESK_DEFAULT));
  const [own, setOwn] = useState<OwnLine[]>(() => pad(clinic.sheet?.own ?? [], OWN_MAX));
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  /** 요약의 연필로 들어온 묶음은 다음 버튼이 요약으로 돌아간다. */
  const [returnTo, setReturnTo] = useState<number | null>(null);
  /** 문구를 고치고 있는 줄의 번호와 고친 글. */
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  // 계정이 확인되면 직접 적는 칸을 늘린다.
  useEffect(() => setOwn((prev) => pad(prev, ownMax)), [ownMax]);

  const code = useMemo(() => encodeSheet(picked), [picked]);
  const ownCode = useMemo(() => encodeOwn(own), [own]);
  const ownCount = own.filter((o) => o.ko.trim()).length;
  const lines = picked.length + ownCount;
  // 계정이 있으면 QR은 계정 주소다(질문지는 서버에). 없으면 고른 질문이 주소 안에 들어간다.
  const accountCode = account.active ? account.clinic?.code : undefined;
  const preview = ownCode ? href("q", code, ownCode) : href("q", code);
  const path = accountCode ? href("c", accountCode) : preview;
  const url = appBase() + path;
  const ownClean = own.filter((o) => o.ko.trim()).map((o) => ({ kind: o.kind, ko: o.ko.trim().slice(0, OWN_LEN) }));
  const save = () => {
    if (!lines) return;
    saveClinic({ sheet: { picked, own: ownClean }, sheetAt: today() });
    if (account.active && account.server) pushSheet(account.server, clinic, { picked, own: ownClean }).catch(() => undefined);
  };

  useEffect(() => {
    let alive = true;
    if (!lines) {
      setQr("");
      return;
    }
    QRCode.toDataURL(url, { width: 480, margin: 1, errorCorrectionLevel: "M" })
      .then((src) => alive && setQr(src))
      .catch(() => alive && setQr(""));
    return () => {
      alive = false;
    };
  }, [url, lines]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const toggle = (i: number) =>
    setPicked((prev) => (prev.includes(i) ? prev.filter((n) => n !== i) : [...prev, i].sort((a, b) => a - b)));
  const setRow = (i: number, patch: Partial<OwnLine>) =>
    setOwn((prev) => prev.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const ownFull = ownCount >= ownMax;
  /** 고친 문구를 빈 '직접 적는 줄'에 넣고, 원래 줄은 뺀다. */
  const rewrite = (i: number) => {
    const ko = draft.trim().slice(0, OWN_LEN);
    if (!ko || ownFull) return;
    setOwn((prev) => {
      const slot = prev.findIndex((row) => !row.ko.trim());
      return prev.map((row, j) => (j === slot ? { kind: DESK_LINES[i].kind, ko } : row));
    });
    setPicked((prev) => prev.filter((n) => n !== i));
    setEditing(null);
  };
  // 화면 번호: 0..묶음 수-1 묶음, 그다음 직접 적는 줄, 요약, QR.
  const ownAt = groups.length;
  const overviewAt = groups.length + 1;

  const groupStep = (group: (typeof groups)[number]): Step => {
    const n = group.keys.filter((k) => picked.includes(deskIndex(k))).length;
    return {
      title: group.title,
      lead: (
        <>
          {group.note} 쓰지 않는 문항은 체크를 끄고, 문구를 바꾸려면 연필을 누르세요.{" "}
          <strong className="steps-tally">{n} / {group.keys.length} 고름</strong>
          {ownFull && <span className="steps-note"> 고친 줄·직접 적은 줄이 {ownMax}줄로 다 차서 더 고칠 수 없습니다.</span>}
        </>
      ),
      next: returnTo !== null ? "다 고쳤어요 · 요약으로" : n ? "다음 묶음" : "우리와 상관없어요 · 다음",
      nextTo: returnTo ?? undefined,
      body: (
        <div className="clinic-picks">
          {group.keys.map((k) => {
            const i = deskIndex(k);
            const on = picked.includes(i);
            if (editing === i)
              return (
                <div key={k} className="clinic-rewrite">
                  <input
                    type="text"
                    value={draft}
                    maxLength={OWN_LEN}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={"고쳐 쓸 문구 · 원래 문구: " + KO[k]}
                  />
                  <div className="row">
                    <button type="button" className="primary" disabled={!draft.trim()} onClick={() => rewrite(i)}>
                      고친 문구로 쓰기
                    </button>
                    <button type="button" onClick={() => setEditing(null)}>
                      취소
                    </button>
                  </div>
                  <p className="muted small">
                    고친 문구는 미리 검수한 번역 대신 환자 화면이 열릴 때 기계 번역되고, 질문지 맨 끝에 붙습니다. 직접 적는
                    줄과 합쳐 {ownMax}줄까지, 한 줄 {OWN_LEN}자까지.
                  </p>
                </div>
              );
            return (
              <div key={k} className="clinic-pick-row">
                <label className={"clinic-pick" + (on ? " on" : "")}>
                  <input type="checkbox" checked={on} onChange={() => toggle(i)} />
                  <span className="clinic-pick-text">
                    <span className="pick-label">
                      {KO[k]}
                      {DESK_LINES[i].kind === "tell" && <em className="badge">안내</em>}
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  className="clinic-pick-edit"
                  disabled={ownFull}
                  aria-label={"문구 고치기: " + KO[k]}
                  title="문구 고치기"
                  onClick={() => {
                    setEditing(i);
                    setDraft(KO[k]);
                  }}
                >
                  <Pencil size={18} aria-hidden />
                </button>
              </div>
            );
          })}
        </div>
      ),
    };
  };

  const steps: Step[] = [
    ...groups.map(groupStep),
    {
      title: "우리 의원만 묻는 것이 있나요?",
      lead: (
        <>
          목록에 없는 것을 직접 적으세요. 미리 번역해 둔 문장이 아니라서 환자 화면이 열릴 때 기계 번역하고, 아래에
          한국어 원문을 함께 보여 줍니다. 기계 번역이므로 복약·검사 안내처럼 틀리면 안 되는 의료 지시는 적지 마세요.
          한 줄 {OWN_LEN}자까지.
        </>
      ),
      next: ownCount ? "다음" : "없어요 · 다음",
      body: (
        <>
          <div className="clinic-owns">
            {own.map((row, i) => (
              <div className="clinic-own" key={i}>
                <input
                  type="text"
                  value={row.ko}
                  maxLength={OWN_LEN}
                  placeholder={i === 0 ? "예: 오늘 진료는 예약 환자만 받습니다" : "비워 두면 들어가지 않습니다"}
                  onChange={(e) => setRow(i, { ko: e.target.value })}
                  aria-label={"직접 적는 줄 " + (i + 1)}
                />
                <div className="seg2" role="group" aria-label="줄의 종류">
                  <button type="button" aria-pressed={row.kind === "ask"} onClick={() => setRow(i, { kind: "ask" })}>
                    질문
                  </button>
                  <button type="button" aria-pressed={row.kind === "tell"} onClick={() => setRow(i, { kind: "tell" })}>
                    안내
                  </button>
                </div>
              </div>
            ))}
          </div>
          <p className="muted small">
            질문은 환자가 예·아니요·모름으로 답하고, 안내는 읽기만 합니다. 환자 이름처럼 사람에 관한 것은 적지
            마세요.
          </p>
        </>
      ),
    },
    {
      title: "이렇게 보입니다",
      lead: `QR을 찍고 등록한 환자는 이 ${lines}줄을 자기 언어로 받고, 직원은 같은 줄의 답을 한국어로 봅니다. 묶음 옆 연필을 누르면 그 묶음만 고치고 이 화면으로 돌아옵니다. 숨·가슴·피 질문에 ‘예’가 있으면 직원 화면 맨 위에 먼저 보입니다. 검사·검진·예진·수납·복약 질문은 환자 목록에서 그 환자에게 보냅니다.`,
      canNext: lines > 0,
      next: "QR 만들기",
      body: (go) => (
        <>
          <div className="sheet-overview">
            {groups.map((g, gi) => {
              const mine = picked.filter((i) => g.keys.includes(DESK_LINES[i].k));
              return (
                <section key={g.title} className={"overview-group" + (mine.length ? "" : " empty")}>
                  <h2>
                    <span className="overview-title">{g.title}</span>
                    <small>{mine.length ? `${mine.length}줄` : "고른 것 없음"}</small>
                    <button
                      type="button"
                      className="overview-edit"
                      aria-label={g.title + " 고치기"}
                      onClick={() => {
                        setReturnTo(overviewAt);
                        setEditing(null);
                        go(gi);
                      }}
                    >
                      <Pencil size={18} aria-hidden /> 고치기
                    </button>
                  </h2>
                  {mine.length > 0 && (
                    <ul className="preview-lines">
                      {mine.map((i) => (
                        <li key={i} className={DESK_LINES[i].kind}>
                          {KO[DESK_LINES[i].k]}
                          {DESK_LINES[i].kind === "tell" && <em className="badge">안내</em>}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
            <section className={"overview-group" + (ownCount ? "" : " empty")}>
              <h2>
                <span className="overview-title">직접 적은 줄·고친 줄</span>
                <small>{ownCount ? `${ownCount}줄 · 기계 번역` : "없음"}</small>
                <button
                  type="button"
                  className="overview-edit"
                  aria-label="직접 적은 줄 고치기"
                  onClick={() => {
                    setReturnTo(overviewAt);
                    go(ownAt);
                  }}
                >
                  <Pencil size={18} aria-hidden /> 고치기
                </button>
              </h2>
              {ownCount > 0 && (
                <ul className="preview-lines">
                  {own
                    .filter((o) => o.ko.trim())
                    .map((o, j) => (
                      <li key={"o" + j} className={o.kind}>
                        {o.ko}
                        {o.kind === "tell" && <em className="badge">안내</em>}
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </div>
          <a className="button" href={preview} target="_blank" rel="noreferrer">
            <FileQuestion size={18} aria-hidden /> 환자에게 보이는 모습 열어 보기
          </a>
        </>
      ),
    },
    {
      title: "인쇄해서 접수대에 두세요",
      lead: accountCode
        ? "의원 계정의 QR입니다. 환자가 찍으면 이름과 동의로 '오늘 온 환자'에 등록되고, 이 기본 질문지가 환자 휴대폰으로 갑니다. 질문지를 고쳐도 주소가 그대로라 다시 인쇄하지 않아도 됩니다."
        : "고른 질문이 QR 주소 안에 들어 있습니다. 질문을 바꾸면 주소가 바뀌므로 다시 인쇄해야 합니다.",
      body: (
        <section className="clinic-out">
          <p className="print-only print-head">
            {clinic.name || "접수"} · 외국어로 접수하려면 이 QR을 찍으세요 · Scan to check in in your language
          </p>
          {qr && <img className="clinic-qr" src={qr} alt="접수 질문지 QR" width={240} height={240} />}
          <div className="row">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(url).then(
                  () => setCopied(true),
                  () => undefined,
                );
              }}
            >
              {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
              {copied ? "복사했습니다" : "링크 복사"}
            </button>
            <button type="button" onClick={() => window.print()}>
              <Printer size={18} aria-hidden /> QR만 인쇄
            </button>
            <a className="row-link" href={href("clinic", "kit")}>
              다국어 안내문과 함께 인쇄 →
            </a>
          </div>
          <p className="clinic-url">
            <LinkIcon size={14} aria-hidden /> {url}
          </p>
          <p className="muted small">
            직접 적은 줄이 길어지면 QR이 촘촘해지니, 인쇄한 뒤 휴대폰으로 한 번 찍어 보세요. 첫 의원이 인쇄하기 전에
            서비스 주소를 정해 두어야 합니다 — 주소를 옮기면 붙여 둔 QR이 열리지 않습니다.
          </p>
        </section>
      ),
    },
  ];

  return (
    <div className="clinic">
      <Steps
        steps={steps}
        start={clinic.sheet ? overviewAt : 0}
        doneLabel="다 됐어요"
        onStep={(i) => {
          // 마지막 화면에 오면 이 질문지를 저장한다(기기와 의원 계정). 표식 키트와 리포트도 이것을 쓴다.
          if (i === steps.length - 1) save();
        }}
        onDone={() => {
          save();
          location.hash = href("clinic");
        }}
      />
    </div>
  );
}
