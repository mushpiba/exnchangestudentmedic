// #/v/<방문 번호>: 의원에 등록한 환자의 휴대폰 화면. 맨 먼저 의원의 기본 질문지가 오고(답하면 접힌다), 그 뒤로
// 의원이 보낸 것(호출, 질문, 안내, 양식, 진료비 확인서, 귀가 안내)이 여기로 온다.
// '약을 먹었나요?'에 '예'라고 하면 약 상자를 찍어 보내는 상자가 열린다(MedBox).
// 방문 토큰은 이 휴대폰(localStorage)에만 있고, 없으면 아무것도 열 수 없다.
// 화면이 보이는 동안 3초마다 다시 가져온다(src/clinic/poll.ts). 호출이 오면 화면 전체로 띄우고 진동·음성으로 알린다.
// 환자는 언제든 '내 기록 지우기'로 의원 목록에서도 지울 수 있다(동의 철회).
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { BellRing, Check, ClipboardList, FileSignature, HelpCircle, House, Info, Trash2, Volume2 } from "lucide-react";
import { KO, useI18n, type MessageKey } from "../i18n";
import type { Locale } from "../i18n/locales";
import { DESK_LINES, encodeSheet } from "../content/desk";
import { translateFromKorean } from "../lib/translate";
import { AskAgain } from "../components/Copy";
import { href } from "../app/router";
import { speak } from "../clinic/lang";
import { usePoll } from "../clinic/poll";
import { SignaturePad } from "../clinic/SignaturePad";
import {
  forgetVisitLocally,
  getServer,
  myVisits,
  type Answer,
  type CallBody,
  type ConsentBody,
  type FormBody,
  type HomecareBody,
  type Inbox,
  type LineBody,
  type MedFound,
  type Msg,
} from "../clinic/server";
import { SheetLines, SheetTop, StaffView, useOwnTranslations, useRows, type Row } from "./Sheet";
import { MED_LINES, MedBox } from "./MedBox";

/** 약을 먹는다고 답했는지. 그러면 약 상자를 찍어 보내는 상자를 연다. */
const takesMeds = (rows: Row[], answers: Record<string, Answer>) =>
  rows.some((r) => r.id.startsWith("n") && MED_LINES.has(DESK_LINES[Number(r.id.slice(1))]?.k) && answers[r.id] === "yes");

const ACK = "naru-call-ack";
const readAck = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(ACK) ?? "[]");
  } catch {
    return [];
  }
};
const writeAck = (ids: string[]) => {
  try {
    localStorage.setItem(ACK, JSON.stringify(ids.slice(-50)));
  } catch {
    /* ignore */
  }
};

/** 직원이 적은 한국어 한 줄을 환자 언어로. 못 하면 빈 글(한국어와 바깥 번역 링크가 남는다). */
function useMT(ko: string | undefined, locale: string) {
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!ko || locale === "ko-KR") {
      setTried(true);
      return;
    }
    let alive = true;
    setTried(false);
    translateFromKorean(ko, locale).then((t) => {
      if (!alive) return;
      setText(t ?? "");
      setTried(true);
    });
    return () => {
      alive = false;
    };
  }, [ko, locale]);
  return { text, tried };
}

/** 미리 번역한 문장(line) 또는 직원이 적은 한국어(ko)를 환자 언어 + 한국어 원문으로. */
/** 미리 번역해 둔 문장의 키. 접수 질문지 번호(line)나 다른 문장의 키(k). 모르면 없음 → 직원이 적은 글로 본다. */
function fixedKey(body: LineBody): MessageKey | undefined {
  if (body.line !== undefined && DESK_LINES[body.line]) return DESK_LINES[body.line].k;
  if (body.k && body.k in KO) return body.k as MessageKey;
  return undefined;
}

function LineText({ body }: { body: LineBody }) {
  const { t, locale } = useI18n();
  const fixed = fixedKey(body);
  const ko = fixed ? KO[fixed] : body.ko ?? "";
  const mt = useMT(fixed ? undefined : ko, locale);
  const says = fixed ? t(fixed) : mt.text;
  return (
    <>
      {says && <p className="sheet-mine">{says}</p>}
      {(!says || locale !== "ko-KR") && (
        <p className={says ? "sheet-ko" : "sheet-mine"} lang="ko" dir="ltr">
          {ko}
        </p>
      )}
      {!fixed && locale !== "ko-KR" && (says ? <small>{t("card.autoTranslated")}</small> :
        mt.tried ? <AskAgain value={ko} /> : <small>{t("intake.translating")}</small>)}
    </>
  );
}

const lineSpeech = (body: LineBody, t: (k: MessageKey) => string) => {
  const k = fixedKey(body);
  return k ? t(k) : "";
};

type Reply = (msg: Msg, answer: object) => Promise<boolean>;

function AskCard({ msg, reply }: { msg: Msg; reply: Reply }) {
  const { t } = useI18n();
  const saved = msg.answer?.a as Answer | undefined;
  const [draft, setDraft] = useState<Answer>();
  const [busy, setBusy] = useState(false);
  const a = draft ?? saved;
  return (
    <>
      <LineText body={msg.body as LineBody} />
      <div className="sheet-buttons" role="group">
        {(["yes", "no", "unknown"] as Answer[]).map((x) => (
          <button key={x} type="button" aria-pressed={a === x} disabled={busy} onClick={() => setDraft(x)}>
            {a === x && <Check size={16} aria-hidden />}
            <span>{x === "yes" ? t("common.yes") : x === "no" ? t("common.no") : t("common.unknown")}</span>
          </button>
        ))}
      </div>
      {a && a !== saved ? (
        <button type="button" className="primary wide" disabled={busy} onClick={async () => {
          setBusy(true);
          if (await reply(msg, { a })) setDraft(undefined);
          setBusy(false);
        }}>{t(busy ? "visit.sending" : "visit.submitForm")}</button>
      ) : saved && <p role="status">{t("visit.answered")} · {t("visit.reanswer")}</p>}
    </>
  );
}

function TellCard({ msg, reply }: { msg: Msg; reply: Reply }) {
  const { t, locale } = useI18n();
  const a = msg.answer?.a as string | undefined;
  const text = lineSpeech(msg.body as LineBody, t);
  return (
    <>
      <LineText body={msg.body as LineBody} />
      <div className="visit-row">
        {text && (
          <button type="button" onClick={() => speak([{ locale: locale as Locale, text }])}>
            <Volume2 size={18} aria-hidden /> {t("visit.speak")}
          </button>
        )}
        <button type="button" aria-pressed={a === "ok"} onClick={() => reply(msg, { a: "ok" })}>
          {a === "ok" && <Check size={16} aria-hidden />} {t("visit.ok")}
        </button>
        <button type="button" aria-pressed={a === "again"} onClick={() => reply(msg, { a: "again" })}>
          {t("visit.again")}
        </button>
      </div>
    </>
  );
}

type MedSlot = (open: boolean) => ReactNode;

function FormCard({ msg, reply, med }: { msg: Msg; reply: Reply; med: MedSlot }) {
  const { t } = useI18n();
  const body = msg.body as FormBody;
  const [answers, setAnswers] = useState<Record<string, Answer>>(() => (msg.answer?.answers as Record<string, Answer>) ?? {});
  const rows = useRows(body.picked ?? [], body.own ?? []);
  const texts = useOwnTranslations(rows, false);
  return (
    <>
      <SheetLines rows={rows} answers={answers} onAnswer={(id, a) => setAnswers((p) => ({ ...p, [id]: a }))} showEnglish={false} {...texts} />
      {med(takesMeds(rows, answers))}
      <p role="status">{t("ux.left", { n: rows.filter((r) => r.kind === "ask" && !answers[r.id]).length })}</p>
      <div className="visit-row">
        <button type="button" className="primary" onClick={() => reply(msg, { answers })}>
          {msg.answeredAt && JSON.stringify(answers) === JSON.stringify(msg.answer?.answers) ? t("visit.answered") : t("visit.submitForm")}
        </button>
      </div>
    </>
  );
}

/** 등록한 뒤 맨 먼저 오는 것: 의원의 기본 질문지. 보내면 접히고('내가 보낸 답'), 고쳐 답할 수 있다. */
function FirstSheet({ rows, initial, send, med }: { rows: Row[]; initial: Record<string, Answer>; send: (a: Record<string, Answer>) => Promise<void>; med: MedSlot }) {
  const { t } = useI18n();
  const [answers, setAnswers] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const texts = useOwnTranslations(rows, false);
  return (
    <section className="visit-first">
      <h2 className="visit-h">{t("visit.firstTitle")}</h2>
      <SheetLines rows={rows} answers={answers} onAnswer={(id, a) => setAnswers((p) => ({ ...p, [id]: a }))} showEnglish={false} {...texts} />
      {med(takesMeds(rows, answers))}
      <p role="status">{t("ux.left", { n: rows.filter((r) => r.kind === "ask" && !answers[r.id]).length })}</p>
      {failed && (
        <p className="send-error" role="alert">
          {t("visit.medFailed")}
        </p>
      )}
      <div className="visit-row">
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            await send(answers).catch(() => setFailed(true));
            setBusy(false);
          }}
        >
          {busy ? t("visit.sending") : t("visit.submitForm")}
        </button>
      </div>
    </section>
  );
}

const won = (n: number) => n.toLocaleString("ko-KR");

function FeeName({ item }: { item: ConsentBody["items"][number] }) {
  const { t, locale } = useI18n();
  const mt = useMT(item.k ? undefined : item.ko, locale);
  const says = item.k && item.k in KO ? t(item.k as MessageKey) : mt.text;
  return (
    <>
      {says && <span>{says}</span>}
      <small lang="ko" dir="ltr">
        {item.ko}
      </small>
    </>
  );
}

function ConsentCard({ msg, reply }: { msg: Msg; reply: Reply }) {
  const { t } = useI18n();
  const body = msg.body as ConsentBody;
  const [sign, setSign] = useState("");
  const onSign = useCallback((url: string) => setSign(url), []);
  const total = body.items.reduce((s, r) => s + (r.won || 0), 0);
  const done = msg.answeredAt ? (msg.answer?.agreed ? "agreed" : "declined") : null;
  return (
    <div className="consent-patient visit-consent">
      <h3>{t("consent.title")}</h3>
      <p>{t("consent.intro")}</p>
      <table className="consent-items">
        <tbody>
          {body.items.map((r, i) => (
            <tr key={i}>
              <td>
                <FeeName item={r} />
              </td>
              <td dir="ltr">{t("consent.won", { n: won(r.won) })}</td>
            </tr>
          ))}
          <tr className="sum">
            <th>{t("consent.total")}</th>
            <td dir="ltr">{t("consent.won", { n: won(total) })}</td>
          </tr>
        </tbody>
      </table>
      {(["consent.covered", "consent.uninsured", "consent.ask"] as MessageKey[]).map((k) => (
        <p key={k}>
          {t(k)}
          <small className="ko-under" lang="ko" dir="ltr">
            {KO[k]}
          </small>
        </p>
      ))}
      {done ? (
        <p className="visit-done">
          <Check size={18} aria-hidden /> {done === "agreed" ? t("visit.agreed") : t("visit.declined")}
        </p>
      ) : (
        <>
          <p className="sign-label">{t("consent.sign")}</p>
          <SignaturePad onChange={onSign} label={t("consent.sign")} />
          <div className="consent-actions">
            <button type="button" className="primary" disabled={!sign} onClick={() => reply(msg, { agreed: true, sign })}>
              {t("consent.agree")}
            </button>
            <button type="button" onClick={() => reply(msg, { agreed: false })}>
              {t("consent.decline")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function HomecareCard({ msg }: { msg: Msg }) {
  const { t } = useI18n();
  const body = msg.body as HomecareBody;
  const code = encodeSheet(body.lines ?? []);
  return (
    <a className="button primary" href={body.next ? href("r", code, body.next) : href("r", code)}>
      <House size={18} aria-hidden /> {t("visit.open")}
    </a>
  );
}

const TITLE: Record<Msg["kind"], MessageKey> = {
  call: "visit.call",
  ask: "visit.ask",
  tell: "visit.tell",
  form: "visit.form",
  consent: "visit.consentDoc",
  homecare: "visit.homecare",
};
const ICON: Record<Msg["kind"], typeof BellRing> = {
  call: BellRing,
  ask: HelpCircle,
  tell: Info,
  form: ClipboardList,
  consent: FileSignature,
  homecare: House,
};

function callText(body: CallBody, t: (k: MessageKey, p?: Record<string, string | number>) => string) {
  return body.to === "room" ? t("visit.callRoom", { room: body.room ?? "" }) : t("visit.callDesk");
}
function callKo(body: CallBody) {
  return body.to === "room" ? KO["visit.callRoom"].replace("{room}", body.room ?? "") : KO["visit.callDesk"];
}

export function Visit({ id }: { id: string }) {
  const { t, locale, rtl } = useI18n();
  const mine = myVisits().find((v) => v.id === id);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [gone, setGone] = useState(!mine);
  const [staff, setStaff] = useState(false);
  const [ack, setAck] = useState<string[]>(readAck);
  const [asking, setAsking] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);
  const [forgotten, setForgotten] = useState(false);
  const [editing, setEditing] = useState(false);
  const dir = rtl ? "rtl" : "ltr";

  const refresh = async () => {
    if (!mine) return;
    const server = await getServer();
    try {
      setInbox(await server.inbox(mine.id, mine.token));
    } catch (e) {
      if (String((e as Error).message).includes("not found")) setGone(true);
      throw e;
    }
  };
  usePoll(refresh, 3000, [id]);
  useEffect(() => {
    const resume = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [refresh]);

  const reply: Reply = async (msg, answer) => {
    if (!mine) return false;
    setActionFailed(false);
    try {
      const server = await getServer();
      await server.answer(mine.id, mine.token, msg.id, answer);
    } catch {
      setActionFailed(true);
      return false;
    }
    await refresh().catch(() => {});
    return true;
  };

  const calls = (inbox?.messages ?? []).filter((m) => m.kind === "call");
  const ringing = [...calls].reverse().find((m) => !ack.includes(m.id) && !m.answer);
  const ringingId = ringing?.id;

  // 새 호출: 진동하고, 기기에 그 언어 음성이 있으면 읽는다(브라우저가 막으면 화면만 보인다).
  useEffect(() => {
    if (!ringing) return;
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    speak([{ locale: locale as Locale, text: callText(ringing.body as CallBody, t) }]);
  }, [ringingId]);

  const answerCall = async (msg: Msg) => {
    if (!await reply(msg, { a: "coming" })) return;
    const next = [...ack, msg.id];
    setAck(next);
    writeAck(next);
  };

  const rows = useRows(inbox?.sheet.picked ?? [], inbox?.sheet.own ?? []);

  const sendSheet = async (answers: Record<string, Answer>) => {
    if (!mine) return;
    const server = await getServer();
    await server.answerSheet(mine.id, mine.token, answers);
    setEditing(false);
    await refresh();
  };
  const saveMeds = async (m: { photos?: string[]; found?: MedFound[]; clear?: boolean }) => {
    if (!mine) return;
    const server = await getServer();
    await server.saveMeds(mine.id, mine.token, m);
    await refresh();
  };
  // 약 상자는 질문지·양식에서 '예'라고 했을 때, 또는 이미 보낸 것이 있을 때 보인다. 어느 쪽에서 보내도 같은 곳에 모인다.
  const med: MedSlot = (open) =>
    open || (inbox && (inbox.medPhotos > 0 || inbox.medFound.length > 0)) ? (
      <MedBox photos={inbox?.medPhotos ?? 0} found={inbox?.medFound ?? []} save={saveMeds} />
    ) : null;

  if (forgotten || gone)
    return (
      <div className="sheetpage visitpage" lang={locale} dir={dir}>
        <SheetTop />
        <p className="visit-gone">{forgotten ? t("visit.forgotten") : t("visit.closed")}</p>
      </div>
    );
  if (!inbox)
    return (
      <div className="sheetpage">
        <p className="muted">{t("common.loading")}</p>
      </div>
    );
  if (staff) return <StaffView rows={rows} answers={inbox.answers} onBack={() => setStaff(false)} />;

  const clinic = inbox.clinic.name;
  const priority = (m: Msg) => m.answeredAt ? 2 : m.kind === "call" ? 0 : 1;
  const msgs = [...inbox.messages].reverse().sort((a, b) => priority(a) - priority(b));
  const keep = new Date(inbox.keepUntil).toLocaleDateString(locale);
  const first = rows.length > 0 && (!inbox.answeredAt || editing);

  return (
    <div className="sheetpage visitpage" lang={locale} dir={dir}>
      <SheetTop />
      {actionFailed && !ringing && <p role="alert">{t("auth.error")}</p>}
      {ringing && (
        <div className="visit-call" role="alertdialog" aria-labelledby="visit-call-title">
          <BellRing size={40} aria-hidden />
          <p id="visit-call-title" className="visit-call-from">
            {t("visit.call", { clinic })}
          </p>
          <p className="visit-call-text">{callText(ringing.body as CallBody, t)}</p>
          {locale !== "ko-KR" && (
            <p className="visit-call-ko" lang="ko" dir="ltr">
              {callKo(ringing.body as CallBody)}
            </p>
          )}
          {actionFailed && <p role="alert">{t("auth.error")}</p>}
          <button type="button" className="primary" onClick={() => answerCall(ringing)}>
            <Check size={20} aria-hidden /> {t("visit.coming")}
          </button>
        </div>
      )}

      <section className="visit-sent">
        <h1>{t("visit.sentTitle", { clinic })}</h1>
        <p>{t("visit.sentLead")}</p>
        <button type="button" onClick={() => setStaff(true)}>
          {t("common.show")}
        </button>
      </section>

      {inbox.answeredAt && !editing && <p role="status">{t("visit.answered")} · <button type="button" onClick={() => setEditing(true)}>{t("visit.reanswer")}</button></p>}
      {msgs.some((m) => !m.answeredAt) && <button type="button" className="ux-pending" onClick={() => document.querySelector(".visit-msgs")?.scrollIntoView({block:"start"})}>{t("visit.inbox")} · {msgs.filter((m) => !m.answeredAt).length}</button>}

      <h2 className="visit-h">{t("visit.inbox")}</h2>
      {msgs.length === 0 && <p className="muted">{t("visit.empty")}</p>}
      <ol className="visit-msgs">
        {msgs.map((m) => {
          const Icon = ICON[m.kind];
          return (
            <li key={m.id} className={"visit-msg kind-" + m.kind + (m.answeredAt ? " answered" : "")}>
              <p className="visit-msg-title">
                <Icon size={18} aria-hidden /> {t(TITLE[m.kind], { clinic })}
                <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</time>
              </p>
              {m.kind === "call" && (
                <>
                  <p className="sheet-mine">{callText(m.body as CallBody, t)}</p>
                  {m.answer ? (
                    <p className="visit-done">
                      <Check size={16} aria-hidden /> {t("visit.coming")}
                    </p>
                  ) : (
                    <button type="button" className="primary" onClick={() => answerCall(m)}>
                      {t("visit.coming")}
                    </button>
                  )}
                </>
              )}
              {m.kind === "ask" && <AskCard msg={m} reply={reply} />}
              {m.kind === "tell" && <TellCard msg={m} reply={reply} />}
              {m.kind === "form" && <FormCard msg={m} reply={reply} med={med} />}
              {m.kind === "consent" && <ConsentCard msg={m} reply={reply} />}
              {m.kind === "homecare" && <HomecareCard msg={m} />}
            </li>
          );
        })}
      </ol>

      {first ? (
        <FirstSheet rows={rows} initial={inbox.answers} send={sendSheet} med={med} />
      ) : (
        med(takesMeds(rows, inbox.answers))
      )}

      {inbox.answeredAt && !editing && rows.length > 0 && (
      <details className="visit-mine">
        <summary>{t("visit.mine")}</summary>
        <ul className="visit-mine-answers">
          {rows
            .filter((r) => r.kind === "ask")
            .map((r) => (
              <li key={r.id}>
                <span>{r.mine || r.ko}</span>
                <strong>
                  {inbox.answers[r.id] === "yes"
                    ? t("common.yes")
                    : inbox.answers[r.id] === "no"
                      ? t("common.no")
                      : inbox.answers[r.id] === "unknown"
                        ? t("common.unknown")
                        : "—"}
                </strong>
              </li>
            ))}
        </ul>
        <button type="button" onClick={() => setEditing(true)}>
          {t("visit.reanswer")}
        </button>
      </details>
      )}

      <footer className="visit-foot">
        <p>{t("visit.keepUntil", { date: keep })}</p>
        {asking ? (
          <div className="visit-forget">
            <p role="alert">{t("visit.forgetConfirm")}</p>
            <div className="visit-row">
              <button type="button" onClick={() => setAsking(false)}>
                {t("common.cancel")}
              </button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  if (!mine) return;
                  setActionFailed(false);
                  try {
                    const server = await getServer();
                    await server.forget(mine.id, mine.token);
                    forgetVisitLocally(mine.id);
                    setForgotten(true);
                  } catch {
                    setActionFailed(true);
                  }
                }}
              >
                <Trash2 size={18} aria-hidden /> {t("visit.forgetYes")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="quiet" onClick={() => setAsking(true)}>
            <Trash2 size={18} aria-hidden /> {t("visit.forget")}
          </button>
        )}
      </footer>
    </div>
  );
}
