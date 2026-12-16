// 접수대 QR을 찍은 환자가 보는 화면. 두 가지 QR이 있다.
//   #/q/<번호>/<직접 적은 줄>  고른 질문이 주소 안에 들어 있다. 계정도 서버도 없다. 답은 화면에만 있다.
//                             지금은 의원의 '환자에게 보이는 모습' 미리 보기와 예전에 인쇄한 QR에 쓴다.
//   #/c/<의원 코드>           의원 계정의 QR. 먼저 이름과 동의로 그 의원에 등록하고(목록에 올라간다), 기본 질문지는
//                             등록한 뒤 환자 화면(#/v)으로 온다(2026-12-01). 동의하지 않으면 '등록하지 않고 쓰기'로
//                             질문지만 화면에서 답하고 보여 준다.
// 환자는 자기 언어로 읽고 답하고, '직원에게 보여 주기'를 누르면 직원이 읽도록 한국어로 바뀐다.
// 의원이 직접 적은 줄만 미리 번역된 것이 없어서, 화면이 열릴 때 번역한다(src/lib/translate.ts).
// 번역이 이상해 보이면 대조할 것이 두 개 있다 — 아래에 늘 있는 한국어 원문과, 켜고 끄는 영어.
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Globe, UserPlus } from "lucide-react";
import { KO, useEnglish, useI18n, type MessageKey } from "../i18n";
import { LOCALES, koreanName, nativeName } from "../i18n/locales";
import { DESK_LINES, DESK_URGENT, type OwnLine } from "../content/desk";
import { translateFromKorean } from "../lib/translate";
import { AskAgain } from "../components/Copy";
import { href } from "../app/router";
import { NaruMark } from "../components/art";
import { KoreanAnswers } from "../clinic/answers";
import { CONSENT_VERSION, KEEP_DAYS, getServer, myVisits, rememberVisit, seoulDay, type Answer } from "../clinic/server";

/** 한 줄. mine은 환자가 읽을 글, ko는 직원이 읽을 글. 의원이 직접 적은 줄은 처음에 mine·en이 비어 있다.
 *  urgent는 '예'일 때 직원 화면 맨 위로 올릴 줄(DESK_URGENT). id는 답의 키("n번호", "o순서"). */
export type Row = { id: string; kind: "ask" | "tell"; mine: string; en: string; ko: string; own: boolean; urgent: boolean };

export function useRows(picked: number[], own: OwnLine[]): Row[] {
  const { t, tk } = useI18n();
  const te = useEnglish();
  const key = JSON.stringify([picked, own]);
  return useMemo<Row[]>(
    () => [
      ...picked
        .filter((i) => DESK_LINES[i])
        .map((i) => ({
          id: "n" + i,
          kind: DESK_LINES[i].kind,
          mine: t(DESK_LINES[i].k),
          en: te(DESK_LINES[i].k),
          ko: tk(DESK_LINES[i].k),
          own: false,
          urgent: DESK_URGENT.has(DESK_LINES[i].k),
        })),
      ...own.map((line, j) => ({ id: "o" + j, kind: line.kind, mine: "", en: "", ko: line.ko, own: true, urgent: false })),
    ],
    // key가 질문지 내용을 대신한다. 주소에서 매번 새로 풀어도 같은 질문지면 다시 번역하지 않는다.
    [key, t, te, tk],
  );
}

/** 의원이 적은 줄을 한 언어로 번역해 줄 id별로 모은다. 번역하지 못한 줄은 들어 있지 않다. */
async function collect(rows: Row[], locale: string) {
  const out = await Promise.all(rows.map((r) => translateFromKorean(r.ko, locale)));
  const got: Record<string, string> = {};
  rows.forEach((r, i) => {
    const text = out[i];
    if (text) got[r.id] = text;
  });
  return got;
}

/** 의원이 적은 줄의 번역. 환자 언어는 열자마자, 영어는 켰을 때만. */
export function useOwnTranslations(rows: Row[], showEnglish: boolean) {
  const { locale } = useI18n();
  const [translated, setTranslated] = useState<Record<string, string>>({});
  const [english, setEnglish] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const owns = useMemo(() => rows.filter((r) => r.own), [rows]);

  // 의원이 적은 줄은 환자가 누르기를 기다리지 않는다. 열자마자 번역해 두고, 아무것도 못 하면 바깥 링크를 보여 준다.
  useEffect(() => {
    if (!owns.length || locale === "ko-KR") {
      setTried(true);
      return;
    }
    let alive = true;
    setTried(false);
    collect(owns, locale).then((got) => {
      if (!alive) return;
      setTranslated(got);
      setTried(true);
    });
    return () => {
      alive = false;
    };
  }, [owns, locale]);

  // 영어는 눌렀을 때만 가져온다. 목록 질문은 이미 영어로 있고, 의원이 적은 줄만 번역이 필요하다.
  useEffect(() => {
    if (!showEnglish || !owns.length) return;
    let alive = true;
    collect(owns, "en-US").then((got) => alive && setEnglish(got));
    return () => {
      alive = false;
    };
  }, [showEnglish, owns]);

  return { translated, english, tried };
}

/** 머리줄: NARU, 영어 켜기, 언어 바꾸기. */
export function SheetTop({ showEnglish, onEnglish }: { showEnglish?: boolean; onEnglish?: () => void }) {
  const { locale, setLocale } = useI18n();
  const [langOpen, setLangOpen] = useState(false);
  return (
    <>
      <header className="sheet-top">
        <span className="brand" dir="ltr" aria-label="NARU">
          <NaruMark />
        </span>
        <span className="sheet-tools">
          {/* 번역을 못 믿겠을 때 대 볼 수 있는 세 번째 글. 어느 언어로 보고 있든 이름은 English 그대로다. */}
          {onEnglish && locale !== "en-US" && (
            <button type="button" className="en-toggle" lang="en" dir="ltr" aria-pressed={!!showEnglish} onClick={onEnglish}>
              English
            </button>
          )}
          <button type="button" className="lang-button" aria-expanded={langOpen} onClick={() => setLangOpen((v) => !v)}>
            <Globe size={18} aria-hidden />
            <span lang={locale}>{LOCALES.find((l) => l.code === locale)?.native}</span>
          </button>
        </span>
      </header>
      {langOpen && (
        <div className="langs sheet-langs">
          {LOCALES.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              dir={l.rtl ? "rtl" : "ltr"}
              aria-pressed={l.code === locale}
              onClick={async () => {
                await setLocale(l.code);
                setLangOpen(false);
              }}
            >
              {l.native}
              {l.code === locale && <Check size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** 질문 줄들. 자기 언어 → (영어) → 한국어 원문, 질문이면 예·아니요·모름. */
export function SheetLines({
  rows,
  answers,
  onAnswer,
  showEnglish,
  translated,
  english,
  tried,
}: {
  rows: Row[];
  answers: Record<string, Answer>;
  onAnswer?: (id: string, a: Answer) => void;
  showEnglish: boolean;
  translated: Record<string, string>;
  english: Record<string, string>;
  tried: boolean;
}) {
  const { t, locale } = useI18n();
  return (
    <ol className="sheet-lines">
      {rows.map((row) => {
        const says = row.own ? translated[row.id] : row.mine;
        const reads = row.own ? english[row.id] : row.en;
        return (
          <li key={row.id} className={row.kind}>
            {says && <p className="sheet-mine">{says}</p>}
            {showEnglish && reads && (
              <p className={says ? "sheet-en" : "sheet-mine"} lang="en" dir="ltr">
                {reads}
              </p>
            )}
            {/* The Korean under each line is there for the member of staff reading over the patient's
                shoulder, and for the patient who thinks the translation came out wrong.
                A Korean-reading patient would just see the same sentence twice. */}
            {(!says || locale !== "ko-KR") && (
              <p className={says || reads ? "sheet-ko" : "sheet-mine"} lang="ko" dir="ltr">
                {row.ko}
              </p>
            )}
            {row.own && locale !== "ko-KR" && (says ? <small>{t("card.autoTranslated")}</small> :
              tried ? <AskAgain value={row.ko} /> : <small role="status">{t("intake.translating")}</small>)}
            {row.kind === "ask" && onAnswer && (
              <div className="sheet-buttons" role="group">
                {(["yes", "no", "unknown"] as Answer[]).map((a) => (
                  <button key={a} type="button" aria-pressed={answers[row.id] === a} onClick={() => onAnswer(row.id, a)}>
                    {answers[row.id] === a && <Check size={16} aria-hidden />}
                    <span>{a === "yes" ? t("common.yes") : a === "no" ? t("common.no") : t("common.unknown")}</span>
                  </button>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** 직원에게 보여 주는 한국어 화면. */
export function StaffView({
  rows, answers, onBack, needsCheckIn = false,
}: {
  rows: Row[];
  answers: Record<string, Answer>;
  onBack: () => void;
  needsCheckIn?: boolean;
}) {
  const { locale, rtl } = useI18n();
  return (
    <div className="sheetpage sheet-staff" lang="ko" dir="ltr">
      <header className="sheet-top">
        <span className="brand" aria-label="NARU">
          <NaruMark />
        </span>
        <button type="button" className="quiet" onClick={onBack}>
          <ArrowLeft size={20} aria-hidden /> 환자 화면으로
        </button>
      </header>
      <h1>환자의 답</h1>
      {needsCheckIn && <p className="sheet-lead">아직 접수되지 않았습니다. 창구에서 접수해 주세요.</p>}
      {/* 직원이 전화 통역을 부를 때 어느 언어인지 바로 말할 수 있게. */}
      <p className="sheet-meta">
        환자 언어 · {koreanName(locale)} (
        <span lang={locale} dir={rtl ? "rtl" : "ltr"}>
          {nativeName(locale)}
        </span>
        )
      </p>
      <KoreanAnswers rows={rows} answers={answers} />
    </div>
  );
}

const CONSENT_POINTS: MessageKey[] = [
  "visit.consentWho",
  "visit.consentWhat",
  "visit.consentWhy",
  "visit.consentKeep",
  "visit.consentRefuse",
  "visit.consentChild",
];

/** 등록 전 동의. 개인정보(이름·언어)와 민감정보(건강 상태 답·약 사진)를 따로 받는다(개인정보 보호법 제15조·제23조).
 *  한국어 원문을 줄마다 아래에 둔다 — 번역은 검수 전 초안이고, 한국어가 기준 문구다. */
function RegisterPanel({ code, clinic }: { code: string; clinic: string }) {
  const { t, locale } = useI18n();
  const [name, setName] = useState("");
  const [personal, setPersonal] = useState(false);
  const [sensitive, setSensitive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const params = { clinic, days: KEEP_DAYS };
  const ko = (k: MessageKey) => KO[k].replace("{clinic}", clinic).replace("{days}", String(KEEP_DAYS));

  const submit = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const server = await getServer();
      const r = await server.submit({
        code,
        locale,
        name: name.trim(),
        answers: {},
        consent: { version: CONSENT_VERSION, personal: true, sensitive: true },
      });
      rememberVisit({ id: r.id, token: r.token, clinic, code, at: new Date().toISOString() });
      location.hash = href("v", r.id);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <section className="send-panel" aria-labelledby="send-title">
      <h2 id="send-title">{t("visit.consentTitle")}</h2>
      <label className="field">
        <span>{t("visit.name")}</span>
        <input type="text" name="patient-name" value={name} maxLength={60} autoComplete="name" placeholder={t("visit.nameHint")} onChange={(e) => setName(e.target.value)} />
      </label>
      <ul className="consent-points">
        {CONSENT_POINTS.map((k) => (
          <li key={k}>
            {t(k, params)}
            {locale !== "ko-KR" && (
              <small lang="ko" dir="ltr">
                {ko(k)}
              </small>
            )}
          </li>
        ))}
      </ul>
      <label className="consent-check">
        <input type="checkbox" checked={personal} onChange={(e) => setPersonal(e.target.checked)} />
        <span>
          {t("visit.agreePersonal")}
          {locale !== "ko-KR" && <small lang="ko">{KO["visit.agreePersonal"]}</small>}
        </span>
      </label>
      <label className="consent-check">
        <input type="checkbox" checked={sensitive} onChange={(e) => setSensitive(e.target.checked)} />
        <span>
          {t("visit.agreeSensitive")}
          {locale !== "ko-KR" && <small lang="ko">{KO["visit.agreeSensitive"]}</small>}
        </span>
      </label>
      <p>
        <a href={href("privacy") + "?desk"} target="_blank" rel="noreferrer">
          {t("visit.privacy")}
        </a>
      </p>
      {failed && (
        <p className="send-error" role="alert">
          {t("visit.failed")}
        </p>
      )}
      <div className="send-actions">
        <button type="button" className="primary" disabled={busy || !name.trim() || !personal || !sensitive} onClick={submit}>
          <UserPlus size={18} aria-hidden /> {busy ? t("visit.sending") : t("visit.register")}
        </button>
      </div>
    </section>
  );
}

export function Sheet({ picked, own, clinic, needsCheckIn = false }: { picked: number[]; own: OwnLine[]; clinic?: string; needsCheckIn?: boolean }) {
  const { t, locale, rtl } = useI18n();
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [showEnglish, setShowEnglish] = useState(false);
  const [showStaff, setShowStaff] = useState(false);
  const mine = { lang: locale, dir: rtl ? "rtl" : "ltr" } as const;
  const rows = useRows(needsCheckIn ? picked.filter((i) => DESK_LINES[i]?.k !== "staff.s.wait") : picked, own);
  const texts = useOwnTranslations(rows, showEnglish);
  useEffect(() => {
    if (!needsCheckIn || showStaff) return;
    window.scrollTo(0, 0);
    document.getElementById("unregistered")?.focus({ preventScroll: true });
  }, [needsCheckIn, showStaff]);

  if (!rows.length && !needsCheckIn)
    return (
      <div className="sheetpage" {...mine}>
        <p className="muted">{t("common.none")}</p>
      </div>
    );

  if (showStaff) return <StaffView rows={rows} answers={answers} onBack={() => setShowStaff(false)} needsCheckIn={needsCheckIn} />;

  const asked = rows.filter((r) => r.kind === "ask");

  return (
    <div className="sheetpage" {...mine}>
      <SheetTop showEnglish={showEnglish} onEnglish={() => setShowEnglish((v) => !v)} />
      {clinic && (
        <p className="sheet-clinic" lang="ko" dir="ltr">
          {clinic}
        </p>
      )}
      {needsCheckIn && <p className="sheet-lead ux-unregistered" tabIndex={-1} id="unregistered">{t("visit.skipLead")}</p>}
      {rows.length > 0 && (
        <SheetLines rows={rows} answers={answers} onAnswer={(id, a) => setAnswers((prev) => ({ ...prev, [id]: a }))} showEnglish={showEnglish} {...texts} />
      )}
      <div className="sheet-foot">
        {asked.length > 0 && <p aria-live="polite">{t("common.selected", { n: Object.keys(answers).length })} / {asked.length} · {t("ux.left", { n: asked.length - Object.keys(answers).length })}</p>}
        <span className="sheet-foot-actions">
          <button type="button" className="primary" onClick={() => setShowStaff(true)}>
            {t("card.show")}
          </button>
        </span>
      </div>
    </div>
  );
}

/** #/c/<의원 코드>: 의원 계정의 QR. 먼저 그 의원에 등록한다. 오늘 이 QR로 이미 등록했으면 그 환자 화면을 연다. */
export function ClinicQr({ code }: { code: string }) {
  const { t, locale, rtl } = useI18n();
  const [got, setGot] = useState<Awaited<ReturnType<Awaited<ReturnType<typeof getServer>>["clinicSheet"]>> | "loading">("loading");
  const [skip, setSkip] = useState(false);
  const mine = { lang: locale, dir: rtl ? "rtl" : "ltr" } as const;
  const again = myVisits().find((v) => v.code === code && seoulDay(new Date(v.at)) === seoulDay());
  useEffect(() => {
    if (again) location.replace(href("v", again.id));
  }, [again?.id]);
  useEffect(() => {
    let alive = true;
    getServer()
      .then((s) => s.clinicSheet(code))
      .then((r) => alive && setGot(r))
      .catch(() => alive && setGot(null));
    return () => {
      alive = false;
    };
  }, [code]);
  if (got === "loading" || again)
    return (
      <div className="sheetpage">
        <p className="muted">{t("common.loading")}</p>
      </div>
    );
  if (!got)
    return (
      <div className="sheetpage" {...mine}>
        <SheetTop />
        <p>{t("visit.noClinic")}</p>
      </div>
    );
  if (skip || !got.accepts)
    return <Sheet picked={got.sheet.picked} own={got.sheet.own ?? []} clinic={got.name} needsCheckIn />;
  return (
    <div className="sheetpage register" {...mine}>
      <SheetTop />
      <p className="sheet-clinic" lang="ko" dir="ltr">
        {got.name}
      </p>
      <h1>{t("visit.registerTitle", { clinic: got.name })}</h1>
      <p>{t("visit.registerLead")}</p>
      <p className="ix-hint">{t("visit.consentWho", { clinic: got.name })} {t("visit.consentKeep", { days: KEEP_DAYS })}</p>
      <button type="button" onClick={() => setSkip(true)}>{t("visit.skip")}</button>
      <p className="muted small">{t("visit.skipLead")}</p>
      <RegisterPanel code={code} clinic={got.name} />
    </div>
  );
}
