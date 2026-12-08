// 오늘 온 환자. 환자가 접수대 QR(#/c/<코드>)을 찍고 이름·동의로 등록하면 여기에 쌓인다(기본 질문지는 그 뒤에 답한다).
//   #/clinic                       오늘 목록이 병·의원 첫 화면이다(Home.tsx). 온 순서대로 쌓이고, 날짜가 바뀌면 새 목록이 된다.
//   #/clinic/patients              같은 오늘 목록
//   #/clinic/patients/<날짜>        그날 목록
//   #/clinic/patients/cal/<연-월>   달력. 환자가 있었던 날만 누를 수 있다.
//   #/clinic/patients/v/<방문>      환자 한 명: 한국어 답과 약 사진, 그리고 환자 휴대폰으로 보내기(호출·질문·검사·처치 안내·
//                                  검진·예진 같은 양식·진료비 확인서·귀가 안내)와 영문 서류
// 목록과 달력은 이 의원이 찾아보는 용도다. 환자 수를 NARU의 리포트·영업에 쓰지 않는다(결정 35).
// 화면이 보이는 동안 몇 초마다 새로 가져온다(src/clinic/poll.ts).
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BellRing,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileSignature,
  FileText,
  HelpCircle,
  House,
  Printer,
  Send,
  Trash2,
  Volume2,
} from "lucide-react";
import { KO, type MessageKey } from "../../i18n";
import { koreanName, nativeName, LOCALES, type Locale } from "../../i18n/locales";
import { href, useRoute } from "../../app/router";
import { DESK_GROUPS, DESK_LINES, deskIndex } from "../../content/desk";
import { useAccount } from "../../clinic/account";
import { usePoll } from "../../clinic/poll";
import { KoreanAnswers, ANSWER_KO, koRows, urgentRows } from "../../clinic/answers";
import { seoulDay, type Answer, type CallBody, type ConsentBody, type FormBody, type HomecareBody, type LineBody, type Msg, type MsgKind, type Server, type VisitDetail, type VisitSummary } from "../../clinic/server";
import { MedFoundList } from "./Meds";
import { ROOMS } from "./Voice";
import { PRESETS } from "./Consent";
import { LINES as HOME_LINES } from "./HomeCareBuilder";

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" });
const dayTitle = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  const w = "일월화수목금토"[new Date(y, m - 1, d).getDay()];
  return `${m}월 ${d}일 (${w})`;
};
const shift = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const rtl = (l: string) => LOCALES.find((x) => x.code === l)?.rtl ?? false;
const won = (n: number) => n.toLocaleString("ko-KR");

function Lang({ locale }: { locale: string }) {
  return (
    <span className="patient-lang">
      {koreanName(locale as Locale)} ·{" "}
      <span lang={locale} dir={rtl(locale) ? "rtl" : "ltr"}>
        {nativeName(locale as Locale)}
      </span>
    </span>
  );
}

// ─── 하루 목록 ────────────────────────────────────────────────────────────────────────────

/** 오늘 목록의 주소는 병·의원 첫 화면이다. */
const dayHref = (day: string) => (day === seoulDay() ? href("clinic") : href("clinic", "patients", day));

export function DayList({ server, day, heading = "h1" }: { server: Server; day: string; heading?: "h1" | "h2" }) {
  const H = heading;
  const [list, setList] = useState<VisitSummary[] | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const today = seoulDay();
  usePoll(async () => setList(await server.visits(day)), 5000, [day]);

  const call = async (v: VisitSummary) => {
    await server.send(v.id, "call", { to: "desk" } satisfies CallBody);
    setSent((p) => ({ ...p, [v.id]: true }));
    setList(await server.visits(day));
  };

  return (
    <div className="patients">
      <div className="patients-head">
        <H>{day === today ? "오늘 온 환자" : dayTitle(day) + " 환자"}</H>
        <a className="button" href={href("clinic", "patients", "cal", day.slice(0, 7))}>
          <CalendarDays size={18} aria-hidden /> 달력
        </a>
      </div>
      <div className="patients-daynav">
        <a className="button quiet" href={dayHref(shift(day, -1))} aria-label="전날">
          <ChevronLeft size={18} aria-hidden /> 전날
        </a>
        <span>{dayTitle(day)}</span>
        {day < today ? (
          <a className="button quiet" href={dayHref(shift(day, 1))} aria-label="다음날">
            다음날 <ChevronRight size={18} aria-hidden />
          </a>
        ) : (
          <span />
        )}
      </div>
      {list === null && <p className="muted">불러오는 중…</p>}
      {list?.length === 0 && (
        <p className="muted">
          {day === today
            ? "아직 접수한 환자가 없습니다."
            : "등록된 환자가 없습니다."}
        </p>
      )}
      {list && list.length > 0 && (
        <>
          <p className="muted small">{list.length}명 · 접수순</p>
          <ol className="patient-list">
            {list.map((v, i) => {
              const urgent = urgentRows(koRows(v.sheet), v.answers).length > 0;
              return (
                <li key={v.id} className={"patient-row" + (v.doneAt ? " done" : "")}>
                  <a className="patient-main" href={href("clinic", "patients", "v", v.id)}>
                    <span className="patient-num">{i + 1}</span>
                    <span className="patient-text">
                      <span className="patient-name">
                        {v.name}
                        <time>{hhmm(v.createdAt)}</time>
                      </span>
                      <Lang locale={v.locale} />
                      <span className="patient-tags">
                        {urgent && <em className="tag sos">응급 신호 답</em>}
                        {!v.answeredAt && v.sheet.picked.length + (v.sheet.own?.length ?? 0) > 0 && <em className="tag">질문지 답 전</em>}
                        {v.medsAt && <em className="tag">약 사진·이름</em>}
                        {v.open > 0 && <em className="tag">답 기다림 {v.open}</em>}
                        {v.calledAt && <em className="tag">호출 {hhmm(v.calledAt)}</em>}
                        {v.doneAt && <em className="tag">끝남</em>}
                      </span>
                    </span>
                  </a>
                  <button type="button" className="patient-call" onClick={() => call(v)} aria-label={v.name + " 접수대 바로 호출"}>
                    {sent[v.id] ? <Check size={18} aria-hidden /> : <BellRing size={18} aria-hidden />} 바로 호출
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="muted small">
            바로 호출하면 환자 휴대폰으로 알림이 갑니다.
          </p>
        </>
      )}
    </div>
  );
}

// ─── 달력 ─────────────────────────────────────────────────────────────────────────────────

function Calendar({ server, month }: { server: Server; month: string }) {
  const [days, setDays] = useState<Record<string, number> | null>(null);
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const count = new Date(y, m, 0).getDate();
  const from = `${month}-01`;
  const to = `${month}-${String(count).padStart(2, "0")}`;
  const today = seoulDay();
  usePoll(
    async () => {
      const rows = await server.days(from, to);
      setDays(Object.fromEntries(rows.map((r) => [r.d, r.n])));
    },
    30000,
    [month],
  );
  const prev = new Date(y, m - 2, 1);
  const next = new Date(y, m, 1);
  const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];

  return (
    <div className="clinic patients">
      <div className="patients-head">
        <h1>
          {y}년 {m}월
        </h1>
        <a className="button" href={href("clinic")}>
          오늘 목록
        </a>
      </div>
      <div className="patients-daynav">
        <a className="button quiet" href={href("clinic", "patients", "cal", ym(prev))}>
          <ChevronLeft size={18} aria-hidden /> {prev.getMonth() + 1}월
        </a>
        <span className="muted small">NARU로 환자가 온 날만 누를 수 있습니다</span>
        {ym(next) <= today.slice(0, 7) ? (
          <a className="button quiet" href={href("clinic", "patients", "cal", ym(next))}>
            {next.getMonth() + 1}월 <ChevronRight size={18} aria-hidden />
          </a>
        ) : (
          <span />
        )}
      </div>
      <div className="cal" role="grid" aria-label={`${y}년 ${m}월`}>
        {"일월화수목금토".split("").map((w) => (
          <span key={w} className="cal-w" role="columnheader">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={"e" + i} />;
          const day = `${month}-${String(d).padStart(2, "0")}`;
          const n = days?.[day] ?? 0;
          const cls = "cal-d" + (day === today ? " today" : "") + (n ? " on" : "");
          return n ? (
            <a key={day} className={cls} href={dayHref(day)} aria-label={`${m}월 ${d}일, ${n}명`}>
              <span>{d}</span>
              <small>{n}명</small>
            </a>
          ) : (
            <span key={day} className={cls} aria-disabled="true">
              <span>{d}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ─── 보내기 ───────────────────────────────────────────────────────────────────────────────

type SendFn = (kind: MsgKind, body: object) => Promise<boolean>;

function CallSend({ send }: { send: SendFn }) {
  const [room, setRoom] = useState("");
  return (
    <div className="send-box">
      <button type="button" className="primary" onClick={() => send("call", { to: "desk" } satisfies CallBody)}>
        <BellRing size={18} aria-hidden /> 접수대 바로 호출
      </button>
      <div className="send-inline">
        <input type="text" value={room} maxLength={12} placeholder="진료실 이름·번호 (예: 2번)" onChange={(e) => setRoom(e.target.value)} aria-label="진료실" />
        <button type="button" disabled={!room.trim()} onClick={() => send("call", { to: "room", room: room.trim() } satisfies CallBody)}>
          진료실 바로 호출
        </button>
      </div>
      <p className="muted small">환자 휴대폰에 환자 언어로 크게 뜨고, 기기에 그 언어 음성이 있으면 읽어 줍니다.</p>
    </div>
  );
}

function LinePick({ kind, send }: { kind: "ask"; send: SendFn }) {
  const [q, setQ] = useState("");
  const [own, setOwn] = useState("");
  const groups = DESK_GROUPS.map((g) => ({ ...g, keys: g.keys.filter((k) => DESK_LINES[deskIndex(k)].kind === kind && (!q || KO[k].includes(q))) })).filter((g) => g.keys.length);
  return (
    <div className="send-box">
      <p className="muted small">목록의 질문을 누르면 이 환자에게 즉시 보냅니다.</p>
      <input type="search" className="search-input" placeholder="질문 찾기 (예: 알레르기)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="send-lines">
        {groups.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            {g.keys.map((k) => (
              <button key={k} type="button" className="send-line" onClick={() => send(kind, { line: deskIndex(k) } satisfies LineBody)}>
                <Send size={16} aria-hidden /> {KO[k]}
              </button>
            ))}
          </section>
        ))}
      </div>
      <div className="send-inline">
        <input type="text" value={own} maxLength={60} placeholder="목록에 없으면 직접 적기 (기계 번역)" onChange={(e) => setOwn(e.target.value)} aria-label="직접 적는 질문" />
        <button type="button" disabled={!own.trim()} onClick={() => send(kind, { ko: own.trim() } satisfies LineBody).then((sent) => sent && setOwn(""))}>
          직접 적은 질문 보내기
        </button>
      </div>
      <p className="muted small">목록 질문은 미리 번역한 문장이고, 직접 적은 질문은 환자 휴대폰에서 기계 번역됩니다. 의료 지시는 직접 적지 마세요.</p>
    </div>
  );
}

function VoiceSend({ send }: { send: SendFn }) {
  const [room, setRoom] = useState(ROOMS[0].id);
  const keys = ROOMS.find((r) => r.id === room)?.keys ?? [];
  return (
    <div className="send-box">
      <p className="muted small">안내 문구를 누르면 이 환자에게 즉시 보냅니다.</p>
      <div className="chips" role="tablist">
        {ROOMS.map((r) => (
          <button key={r.id} type="button" role="tab" className={"chip" + (r.id === room ? " on" : "")} aria-selected={r.id === room} onClick={() => setRoom(r.id)}>
            {r.title}
          </button>
        ))}
      </div>
      <div className="send-lines">
        {keys.map((k) => (
          <button key={k} type="button" className="send-line" onClick={() => send("tell", { k } satisfies LineBody)}>
            <Send size={16} aria-hidden /> {KO[k]}
          </button>
        ))}
      </div>
      <p className="muted small">안내는 환자 휴대폰에 크게 뜨고 '소리로 듣기'로 들을 수 있습니다.</p>
    </div>
  );
}

/** 기본 질문지 밖의 묶음(진료 안내·검사·수납·복약·국가건강검진·예방접종 예진)을 양식으로 보낸다.
 *  묶음을 누르면 줄이 모두 켜진 채 펼쳐지고, 우리 의원이 묻지 않는 줄은 끄고 보낸다. */
function FormSend({ send }: { send: SendFn }) {
  const groups = DESK_GROUPS.filter((g) => !g.basic);
  const [open, setOpen] = useState<string | null>(null);
  const [off, setOff] = useState<number[]>([]);
  const group = groups.find((g) => g.title === open);
  const picked = group ? group.keys.map(deskIndex).filter((i) => !off.includes(i)) : [];
  return (
    <div className="send-box">
      <div className="chips" role="tablist">
        {groups.map((g) => (
          <button
            key={g.title}
            type="button"
            role="tab"
            className={"chip" + (g.title === open ? " on" : "")}
            aria-selected={g.title === open}
            onClick={() => (setOpen(g.title === open ? null : g.title), setOff([]))}
          >
            {g.title}
          </button>
        ))}
      </div>
      {group && (
        <>
          <p className="muted small">{group.note}</p>
          <div className="clinic-picks">
            {group.keys.map((k) => {
              const i = deskIndex(k);
              return (
                <label key={k} className={"clinic-pick" + (off.includes(i) ? "" : " on")}>
                  <input type="checkbox" checked={!off.includes(i)} onChange={(e) => setOff((prev) => (e.target.checked ? prev.filter((x) => x !== i) : [...prev, i]))} />
                  <span>{KO[k]}</span>
                </label>
              );
            })}
          </div>
          <button type="button" className="primary" disabled={!picked.length} onClick={() => send("form", { title: group.title, picked, own: [] } satisfies FormBody).then((sent) => sent && setOpen(null))}>
            <ClipboardList size={18} aria-hidden /> {group.title} 보내기 · {picked.length}줄
          </button>
        </>
      )}
      <p className="muted small">환자가 답하면 아래 기록에 한국어로 표시됩니다.</p>
    </div>
  );
}

function ConsentSend({ send }: { send: SendFn }) {
  const [rows, setRows] = useState(() => [
    ...PRESETS.map((p) => ({ k: p.k as string | undefined, ko: KO[p.k], won: p.won, on: false })),
    { k: undefined, ko: "", won: 0, on: false },
  ]);
  const chosen = rows.filter((r) => r.on && r.ko.trim());
  const total = chosen.reduce((s, r) => s + (r.won || 0), 0);
  const set = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((p) => p.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="send-box">
      <div className="fee-rows">
        {rows.map((r, i) => (
          <div key={i} className="fee-row">
            <label className="fee-name">
              <input type="checkbox" checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} />
              {r.k ? <span>{r.ko}</span> : <input type="text" value={r.ko} maxLength={40} placeholder="직접 적는 항목 (기계 번역)" onChange={(e) => set(i, { ko: e.target.value, on: !!e.target.value })} />}
            </label>
            <input className="fee-won" type="number" min={0} step={1000} value={r.won} onChange={(e) => set(i, { won: Number(e.target.value) || 0 })} aria-label={(r.ko || "항목") + " 금액"} />
            <span className="fee-unit">원</span>
          </div>
        ))}
      </div>
      <p>
        합계 <strong>{won(total)}원</strong>
      </p>
      <button type="button" className="primary" disabled={!chosen.length} onClick={() => send("consent", { items: chosen.map(({ k, ko, won }) => ({ k, ko, won })) } satisfies ConsentBody)}>
        <FileSignature size={18} aria-hidden /> 환자 휴대폰으로 보내기
      </button>
      <p className="muted small">환자가 자기 언어로 읽고 서명하면 아래 기록에 서명과 함께 돌아옵니다. 인쇄해 차트에 붙이세요(의료법 제45조).</p>
    </div>
  );
}

function HomecareSend({ send }: { send: SendFn }) {
  const [picked, setPicked] = useState<MessageKey[]>(["staff.s.prescription", "staff.s.comeBackIf"]);
  const [next, setNext] = useState("");
  const toggle = (k: MessageKey) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  return (
    <div className="send-box">
      {HOME_LINES.map((g) => (
        <section key={g.title}>
          <h3>{g.title}</h3>
          <div className="chips">
            {g.keys.map((k) => (
              <button key={k} type="button" className={"chip" + (picked.includes(k) ? " on" : "")} aria-pressed={picked.includes(k)} onClick={() => toggle(k)}>
                {KO[k]}
              </button>
            ))}
          </div>
        </section>
      ))}
      <label className="field">
        <span>다음 진료일 (없으면 비워 두기)</span>
        <input type="date" value={next} onChange={(e) => setNext(e.target.value)} />
      </label>
      <button
        type="button"
        className="primary"
        disabled={!picked.length}
        onClick={() => send("homecare", { lines: picked.map(deskIndex).sort((a, b) => a - b), ...(next ? { next } : {}) } satisfies HomecareBody)}
      >
        <House size={18} aria-hidden /> 환자 휴대폰으로 보내기
      </button>
      <p className="muted small">특정 약국을 지정하지 않는 약국 카드가 함께 나옵니다(약사법 제24조).</p>
    </div>
  );
}

const SENDERS: { kind: MsgKind | "voice"; title: string; icon: typeof BellRing }[] = [
  { kind: "call", title: "호출", icon: BellRing },
  { kind: "ask", title: "질문", icon: HelpCircle },
  { kind: "voice", title: "검사·처치 안내", icon: Volume2 },
  { kind: "form", title: "양식", icon: ClipboardList },
  { kind: "consent", title: "비급여 동의서", icon: FileSignature },
  { kind: "homecare", title: "귀가 안내", icon: House },
];

// ─── 보낸 것과 받은 답 (한국어) ────────────────────────────────────────────────────────────

function lineKo(body: LineBody) {
  if (body.line !== undefined && DESK_LINES[body.line]) return KO[DESK_LINES[body.line].k];
  if (body.k && body.k in KO) return KO[body.k as MessageKey];
  return (body.ko ?? "") + " (직접 적음)";
}

function printOne(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("print-one");
  document.body.classList.add("printing-one");
  window.print();
  document.body.classList.remove("printing-one");
  el.classList.remove("print-one");
}

function History({ v, clinicName }: { v: VisitDetail; clinicName: string }) {
  const [limit, setLimit] = useState(5);
  const msgs = [...v.messages].reverse();
  if (!msgs.length) return <p className="muted">아직 보낸 것이 없습니다.</p>;
  return (
    <><ol className="msg-history">
      {msgs.slice(0, limit).map((m: Msg) => {
        const seen = m.seenAt ? "휴대폰에 도착" : "아직 안 열림";
        const a = m.answer as Record<string, unknown> | null;
        return (
          <li key={m.id} className={"msg-item kind-" + m.kind}>
            <p className="msg-meta">
              <time>{hhmm(m.createdAt)}</time> · {SENDERS.find((s) => s.kind === m.kind || (s.kind === "voice" && m.kind === "tell"))?.title} · <span className={m.seenAt ? "" : "muted"}>{seen}</span>
            </p>
            {m.kind === "call" && (
              <p>
                {(m.body as CallBody).to === "room" ? `${(m.body as CallBody).room} 진료실로` : "접수대로"}
                {a?.a === "coming" && <strong className="msg-answer">가고 있어요</strong>}
              </p>
            )}
            {(m.kind === "ask" || m.kind === "tell") && (
              <p>
                {lineKo(m.body as LineBody)}
                {a?.a ? (
                  <strong className="msg-answer">{m.kind === "ask" ? ANSWER_KO[a.a as Answer] : a.a === "ok" ? "이해했어요" : "다시 말해 달라고 함"}</strong>
                ) : m.kind === "ask" ? (
                  <span className="msg-wait">답 기다림</span>
                ) : null}
              </p>
            )}
            {m.kind === "form" && (
              <>
                <p>
                  {(m.body as FormBody).title}
                  {!m.answeredAt && <span className="msg-wait">답 기다림</span>}
                </p>
                {m.answeredAt && <KoreanAnswers rows={koRows(m.body as FormBody)} answers={(a?.answers as Record<string, Answer>) ?? {}} />}
              </>
            )}
            {m.kind === "consent" && (
              <article className="consent-paper msg-consent" id={"c-" + m.id}>
                <h3>비급여 진료비용 사전 고지 확인서</h3>
                <p className="small">
                  {clinicName} · 환자 {v.name} · 언어 {koreanName(v.locale as Locale)} · 보낸 시각 {new Date(m.createdAt).toLocaleString("ko-KR")}
                </p>
                <table className="consent-items">
                  <tbody>
                    {(m.body as ConsentBody).items.map((r, i) => (
                      <tr key={i}>
                        <td>{r.ko}</td>
                        <td>{won(r.won)}원</td>
                      </tr>
                    ))}
                    <tr className="sum">
                      <th>합계</th>
                      <td>{won((m.body as ConsentBody).items.reduce((s, r) => s + (r.won || 0), 0))}원</td>
                    </tr>
                  </tbody>
                </table>
                {m.answeredAt ? (
                  <>
                    <p>
                      <strong>{a?.agreed ? "환자가 금액을 확인하고 진료를 받겠다고 동의했습니다." : "환자가 받지 않겠다고 했습니다."}</strong>
                      <br />
                      <span className="small">답한 시각 {new Date(m.answeredAt).toLocaleString("ko-KR")}</span>
                    </p>
                    {typeof a?.sign === "string" && a.sign.startsWith("data:image/") && <img className="consent-sign" src={a.sign} alt="환자 서명" />}
                    <button type="button" className="no-print" onClick={() => printOne("c-" + m.id)}>
                      <Printer size={18} aria-hidden /> 이 확인서 인쇄
                    </button>
                  </>
                ) : (
                  <p className="msg-wait">서명 기다림</p>
                )}
              </article>
            )}
            {m.kind === "homecare" && (
              <p>
                {(m.body as HomecareBody).lines.map((i) => (DESK_LINES[i] ? KO[DESK_LINES[i].k] : "")).join(" / ")}
                {(m.body as HomecareBody).next && ` · 다음 진료일 ${(m.body as HomecareBody).next}`}
              </p>
            )}
          </li>
        );
      })}
    </ol>
    {msgs.length > limit && <button onClick={() => setLimit(limit + 10)}>이전 기록 더 보기 · {msgs.length - limit}건</button>}</>
  );
}

/** 환자가 보낸 약 사진과 이름으로 찾은 약. 사진은 크므로 바뀌었을 때만 따로 가져온다. */
function MedSection({ server, v }: { server: Server; v: VisitDetail }) {
  const [photos, setPhotos] = useState<string[]>([]);
  const [big, setBig] = useState<string | null>(null);
  useEffect(() => {
    if (!v.medsAt || !v.medPhotos) {
      setPhotos([]);
      return;
    }
    let alive = true;
    server
      .meds(v.id)
      .then((m) => alive && setPhotos(m.photos ?? []))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [v.id, v.medsAt, v.medPhotos]);
  if (!v.medsAt || (!v.medPhotos && !v.medFound.length)) return null;
  return (
    <section className="patient-meds">
      <h2>먹고 있는 약</h2>
      {photos.length > 0 && (
        <div className="med-thumbs">
          {photos.map((src, i) => (
            <button key={i} type="button" className="med-thumb" onClick={() => setBig(src)} aria-label={`약 사진 ${i + 1} 크게 보기`}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
      {big && (
        <div className="med-big" role="dialog" aria-label="약 사진" onClick={() => setBig(null)}>
          <img src={big} alt="환자가 보낸 약 사진" />
          <button type="button" className="primary">
            닫기
          </button>
        </div>
      )}
      <MedFoundList found={v.medFound} />
      <p className="muted small">환자가 직접 찍거나 고른 것입니다. 성분 대조·대체 처방 판단은 하지 않습니다.</p>
    </section>
  );
}

function Detail({ server, id, clinicName }: { server: Server; id: string; clinicName: string }) {
  const [v, setV] = useState<VisitDetail | null>(null);
  const [gone, setGone] = useState(false);
  const [open, setOpen] = useState<MsgKind | "voice" | null>(null);
  const [flash, setFlash] = useState("");
  const [askDelete, setAskDelete] = useState(false);
  const [manageError, setManageError] = useState("");
  usePoll(
    async () => {
      try {
        setV(await server.visit(id));
      } catch (e) {
        if (String((e as Error).message).includes("not found")) setGone(true);
        throw e;
      }
    },
    3000,
    [id],
  );
  const rows = useMemo(() => (v ? koRows(v.sheet) : []), [v?.id]);
  // 답이 오면 한국어 답을 다시 그린다(질문지는 등록한 그때의 것이라 바뀌지 않는다).

  const send: SendFn = async (kind, body) => {
    try {
      await server.send(id, kind, body);
    } catch {
      setFlash("보내지 못했습니다. 연결을 확인하고 다시 시도하세요.");
      return false;
    }
    setFlash("보냈습니다");
    await server.visit(id).then(setV).catch(() => {});
    setTimeout(() => setFlash((text) => text === "보냈습니다" ? "" : text), 2500);
    return true;
  };

  if (gone)
    return (
      <div className="clinic">
        <p>이 환자의 기록이 없습니다. 환자가 지웠거나 보관 기간({90}일)이 지났습니다.</p>
        <a className="button" href={href("clinic")}>
          목록으로
        </a>
      </div>
    );
  if (!v) return <p className="muted">불러오는 중…</p>;
  const backDay = dayHref(v.day);

  return (
    <div className="clinic patients patient-detail">
      <a className="button quiet" href={backDay}>
        <ArrowLeft size={18} aria-hidden /> {v.day === seoulDay() ? "오늘 목록" : dayTitle(v.day) + " 목록"}
      </a>
      <h1>{v.name}</h1>
      <p className="sheet-meta">
        <Lang locale={v.locale} /> · {hhmm(v.createdAt)}에 등록 · 동의 {hhmm(v.consentAt)}
      </p>

      <section className="send-bar" aria-label="환자 휴대폰으로 보내기">
        <h2>환자 휴대폰으로 보내기</h2>
        <div className="send-kinds">
          {SENDERS.map((s) => (
            <button key={s.kind} type="button" aria-label={`${s.title} ${open === s.kind ? "닫기" : "열기"}`} aria-expanded={open === s.kind} onClick={() => setOpen(open === s.kind ? null : s.kind)}>
              <s.icon size={18} aria-hidden /> {s.title}
            </button>
          ))}
        </div>
        {flash && (
          <p className="send-flash" role="status">
            {flash}
          </p>
        )}
        {open === "call" && <CallSend send={send} />}
        {open === "ask" && <LinePick kind="ask" send={send} />}
        {open === "voice" && <VoiceSend send={send} />}
        {open === "form" && <FormSend send={send} />}
        {open === "consent" && <ConsentSend send={send} />}
        {open === "homecare" && <HomecareSend send={send} />}
        <p className="send-also">
          <a className="button quiet" href={href("clinic", "cert", "v", v.id)}>
            <FileText size={18} aria-hidden /> 영문 진단서·확인서 만들기
          </a>
        </p>
      </section>

      <section>
        <h2>기본 질문지의 답</h2>
        {!rows.length ? (
          <p className="muted">기본 질문지가 없을 때 등록한 환자입니다. 위의 '질문 열기'나 '양식 열기'에서 필요한 항목을 보내세요.</p>
        ) : v.answeredAt ? (
          <>
            <p className="muted small">{hhmm(v.answeredAt)}에 답했습니다.</p>
            <KoreanAnswers rows={rows} answers={v.answers} />
          </>
        ) : (
          <p className="muted">아직 답하지 않았습니다. 환자 휴대폰에 기본 질문지가 떠 있습니다.</p>
        )}
      </section>

      <MedSection server={server} v={v} />

      <section>
        <h2>보낸 것과 받은 답</h2>
        <History v={v} clinicName={clinicName} />
      </section>

      <section className="patient-end">
        {manageError && <p role="alert">{manageError}</p>}
        <button type="button" onClick={async () => {
          setManageError("");
          try {
            await server.finish(id, !v.doneAt);
            setV(await server.visit(id));
          } catch {
            setManageError("진료 상태를 확인하지 못했습니다. 다시 확인해 주세요.");
          }
        }}>
          <Check size={18} aria-hidden /> {v.doneAt ? "끝남 표시 지우기" : "진료 끝남으로 표시"}
        </button>
        {askDelete ? (
          <span className="patient-delete">
            <span>이 환자의 답·메시지·서명을 모두 지웁니다. 되돌릴 수 없습니다.</span>
            <button type="button" onClick={() => setAskDelete(false)}>
              취소
            </button>
            <button
              type="button"
              className="danger"
              onClick={async () => {
                setManageError("");
                try {
                  await server.remove(id);
                  location.hash = backDay;
                } catch {
                  setManageError("기록을 지우지 못했습니다. 다시 시도해 주세요.");
                }
              }}
            >
              <Trash2 size={18} aria-hidden /> 지우기
            </button>
          </span>
        ) : (
          <button type="button" className="quiet" onClick={() => setAskDelete(true)}>
            <Trash2 size={18} aria-hidden /> 기록 지우기
          </button>
        )}
      </section>
    </div>
  );
}

export function ClinicPatients() {
  const route = useRoute();
  const account = useAccount();
  if (!account.server) return <p className="muted">불러오는 중…</p>;
  const server = account.server;
  const name = account.clinic?.name ?? "";
  if (route[2] === "v" && route[3]) return <Detail server={server} id={route[3]} clinicName={name} />;
  if (route[2] === "cal") return <Calendar server={server} month={/^\d{4}-\d{2}$/.test(route[3] ?? "") ? route[3] : seoulDay().slice(0, 7)} />;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(route[2] ?? "") ? route[2] : seoulDay();
  return (
    <div className="clinic">
      <DayList server={server} day={day} />
    </div>
  );
}
