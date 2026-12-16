// #/me: 환자의 '내 정보'(2026-12-02). 로그인 → 기록 저장 동의 → 저장한 증상 카드, 즐겨찾는 병원·약국, 기본 건강 정보,
// 의원에 보낸 기록, 계정. 건강 정보가 서버(학생 본인 계정)에 남는 곳이라 동의 전에는 아무것도 저장하지 않는다(04번 결정 10).
// 탭은 이미 여섯 개라(375px, 16개 언어) 탭바가 아니라 위쪽 사람 아이콘으로 들어온다.
import { useEffect, useState } from "react";
import { EmailField } from "../components/EmailField";
import { Check, ClipboardList, LogOut, MapPin, Navigation, Pencil, Phone, RotateCcw, Send, Star, Trash2, UserRound } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { koreanName, nativeName, type Locale } from "../i18n/locales";
import { go, href } from "../app/router";
import { emptyCard, useCard } from "../state/card";
import { useIntakeText } from "../intake/text";
import { setMain, setOwnWords } from "../intake/engine";
import { CardLines, useLineText } from "../components/CardLines";
import { InsuranceLink, InsuranceSettings } from "../components/Insurance";
import { Bilingual, Chip, PageHead, Section } from "../components/ui";
import { ALLERGY_KINDS, PAST } from "../content/symptoms";
import { myVisits } from "../clinic/server";
import { openInNaverMap } from "../lib/naver";
import { googleMapsSearchUrl } from "../lib/google-maps";
import { agreeMe, eraseMe, refreshMe, removeCard, saveHealth, signOutMe, toggleFav, useMe } from "../patient/account";
import { endPatientTest, startPatientTest } from "../patient/testSeed";
import type { Health, SavedCard } from "../patient/server";

const useDay = () => {
  const { locale } = useI18n();
  return (at: string) => new Date(at).toLocaleDateString(locale);
};

/** 테스트 단계 전용(2026-12-02). 공개 출시 때 지운다. */
export function TestBar() {
  const { t } = useI18n();
  return (
    <div className="test-bar ux-demo" role="status">
      <span>{t("ux.demo")}</span>
      <button type="button" onClick={endPatientTest}>{t("auth.signOut")}</button>
    </div>
  );
}

function SignIn() {
  const { t } = useI18n();
  const { server } = useMe();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<MessageKey | "">("");

  const run = async (fn: () => Promise<void>, ok?: MessageKey) => {
    setBusy(true);
    setNote("");
    try {
      await fn();
      if (ok) setNote(ok);
    } catch (e) {
      const m = String((e as Error).message);
      setNote(/expired|invalid/i.test(m) ? "me.codeWrong" : /rate|seconds/i.test(m) ? "me.tooFast" : "auth.error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="me">
      <PageHead title={t("me.title")} intro={t("me.intro")} icon={<UserRound />} />
      <form
        className="card-box me-signin"
        onSubmit={(e) => {
          e.preventDefault();
          if (!server || busy) return;
          if (!sent) {
            run(async () => (await server.sendCode(email.trim()), setSent(true)), "me.codeSent");
          } else if (code.length >= 6) run(async () => (await server.verify(email.trim(), code), await refreshMe()));
        }}
      >
        <EmailField label={t("me.email")} hint={t("auth.emailFormat")} value={email} readOnly={sent} onChange={setEmail} />
        {sent && (
          <label className="field">
            <span>{t("me.code")}</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
            />
          </label>
        )}
        {note && (
          <p className={note === "me.codeSent" ? "muted" : "account-note"} role="status">
            {t(note)}
          </p>
        )}
        <div className="row">
          {sent && (
            <button type="button" disabled={busy} onClick={() => (setSent(false), setCode(""), setNote(""))}>
              {t("me.changeEmail")}
            </button>
          )}
          <button type="submit" className="primary" disabled={busy || !server || (sent && code.length < 6)}>
            {t(sent ? "auth.signIn" : "auth.sendCode")}
          </button>
        </div>
        <p className="muted small">{t("me.newUser")}</p>
      </form>
      {import.meta.env.DEV && <div className="test-entry">
        <button type="button" className="test-button" onClick={startPatientTest}>{t("common.sample")} · {t("me.title")}</button>
        <p className="muted small">{t("ux.demo")}</p>
      </div>}
    </section>
  );
}

/** 로그인했지만 아직 기록 저장에 동의하지 않았을 때. */
function Consent() {
  const { t } = useI18n();
  const me = useMe();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const points: MessageKey[] = ["me.consentWhat", "insurance.saveHint", "me.consentWhy", "me.consentWho", "me.consentKeep", "me.consentRefuse"];
  return (
    <section className="me">
      <PageHead title={t("me.consentTitle")} intro={t("me.consentLead")} icon={<UserRound />} />
      <ul className="steps-points">
        {points.map((k) => (
          <li key={k}>
            <Check aria-hidden />
            <span>{t(k)}</span>
          </li>
        ))}
      </ul>
      <a className="out" href={href("privacy")}>
        {t("visit.privacy")}
      </a>
      <label className="consent-check">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        <span>{t("me.consentCheck")}</span>
      </label>
      {failed && (
        <p className="account-note" role="alert">
          {t("me.saveFailed")}
        </p>
      )}
      <div className="row">
        <button
          type="button"
          className="primary"
          disabled={!checked || busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            try {
              await agreeMe();
            } catch {
              setFailed(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          {t("me.consentAgree")}
        </button>
        <a className="button" href={href("home")}>
          {t("me.notNow")}
        </a>
        {me.live && (
          <button type="button" onClick={signOutMe}>
            <LogOut size={18} aria-hidden /> {t("auth.signOut")}
          </button>
        )}
      </div>
    </section>
  );
}

/** 카드 목록에 쓰는 이름: 첫 줄(주요 증상)을 학생 언어로. */
function CardTitle({ card }: { card: SavedCard }) {
  const { value } = useLineText();
  const first = card.lines[0];
  return <>{first ? first.values.map((v) => value(v, false)).join(", ") : ""}</>;
}

/** 직원이 읽는 쪽은 한국어(크게), 학생 언어는 그 아래. 고르지 않은 칸은 보이지 않는다. */
function HealthView({ health }: { health: Health }) {
  const { t } = useI18n();
  const all: { k: MessageKey; chips: MessageKey[]; text?: string }[] = [
    { k: "card.allergy", chips: health.allergy.map((a) => ("allergy." + a) as MessageKey), text: health.allergyText },
    { k: "card.past", chips: health.past.map((p) => ("past." + p) as MessageKey) },
    { k: "card.meds", chips: [], text: health.meds },
    { k: "me.contact", chips: [], text: health.contact },
  ];
  const rows = all.filter((r) => r.chips.length || r.text?.trim());
  if (!rows.length) return <p className="muted">{t("me.healthEmpty")}</p>;
  return (
    <dl className="me-health">
      {rows.map((r) => (
        <div key={r.k}>
          <dt>
            <Bilingual k={r.k} />
          </dt>
          <dd>
            {r.chips.map((c) => (
              <span className="me-chip" key={c}>
                <Bilingual k={c} />
              </span>
            ))}
            {r.text?.trim() && <span dir="auto">{r.text.trim()}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function HealthSection({ health }: { health: Health }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(health);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<MessageKey | "">("");
  useEffect(() => {
    if (note === "me.saved" && !editing) document.getElementById("health-status")?.focus();
  }, [note, editing]);
  // '없음'·'모름'은 다른 병과 함께 고를 수 없다(증상 카드와 같은 규칙).
  const togglePast = (p: string) => {
    const has = draft.past.includes(p);
    let next = has ? draft.past.filter((x) => x !== p) : [...draft.past, p];
    if (!has) next = ["none", "unknown"].includes(p) ? [p] : next.filter((x) => x !== "none" && x !== "unknown");
    setDraft({ ...draft, past: next });
  };
  const toggleAllergy = (a: string) =>
    setDraft({ ...draft, allergy: draft.allergy.includes(a) ? draft.allergy.filter((x) => x !== a) : [...draft.allergy, a] });

  return (
    <Section title={t("me.health")}>
      <p className="muted">{t("me.healthLead")}</p>
      {!editing ? (
        <>
          <HealthView health={health} />
          {note && (
            <p id="health-status" tabIndex={-1} className={note === "me.saved" ? "muted" : "account-note"} role="status">
              {t(note)}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              setDraft(health);
              setNote("");
              setEditing(true);
            }}
          >
            <Pencil size={18} aria-hidden /> {t("common.edit")}
          </button>
        </>
      ) : (
        <div className="me-health-edit">
          <fieldset>
            <legend>{t("card.allergy")}</legend>
            <div className="choices">
              {ALLERGY_KINDS.map((a) => (
                <Chip key={a} on={draft.allergy.includes(a)} onClick={() => toggleAllergy(a)}>
                  {t(("allergy." + a) as MessageKey)}
                </Chip>
              ))}
            </div>
            <input
              aria-label={t("intake.allergyText")}
              placeholder={t("intake.allergyText")}
              dir="auto"
              value={draft.allergyText}
              onChange={(e) => setDraft({ ...draft, allergyText: e.target.value.slice(0, 200) })}
            />
          </fieldset>
          <fieldset>
            <legend>{t("card.past")}</legend>
            <div className="choices">
              {PAST.map((p) => (
                <Chip key={p} on={draft.past.includes(p)} onClick={() => togglePast(p)}>
                  {t(("past." + p) as MessageKey)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>{t("card.meds")}</span>
            <textarea rows={2} dir="auto" placeholder={t("me.medsHint")} value={draft.meds} onChange={(e) => setDraft({ ...draft, meds: e.target.value.slice(0, 300) })} />
          </label>
          <label className="field">
            <span>{t("me.contact")}</span>
            <input dir="auto" placeholder={t("me.contactHint")} value={draft.contact} onChange={(e) => setDraft({ ...draft, contact: e.target.value.slice(0, 120) })} />
          </label>
          <div className="row">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await saveHealth(draft);
                  setNote("me.saved");
                  setEditing(false);
                } catch {
                  setNote("me.saveFailed");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("common.save")}
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              {t("common.cancel")}
            </button>
          </div>
          {note === "me.saveFailed" && (
            <p className="account-note" role="alert">
              {t(note)}
            </p>
          )}
        </div>
      )}
    </Section>
  );
}

function AccountSection() {
  const { t } = useI18n();
  const me = useMe();
  const day = useDay();
  const [confirming, setConfirming] = useState(false);
  return (
    <Section title={t("me.account")}>
      <div className="card-box me-account">
        <p dir="ltr">{me.session?.email}</p>
        {me.row && <p className="muted small">{t("me.agreedOn", { date: day(me.row.consentAt) })}</p>}
        <div className="row">
          {me.live && (
            <button type="button" onClick={signOutMe}>
              <LogOut size={18} aria-hidden /> {t("auth.signOut")}
            </button>
          )}
          <button type="button" aria-expanded={confirming} onClick={() => setConfirming(!confirming)}>
            <Trash2 size={18} aria-hidden /> {t("me.erase")}
          </button>
        </div>
        {confirming && (
          <div className="confirm" role="alertdialog" aria-label={t("me.eraseConfirm")}>
            <p>{t("me.eraseConfirm")}</p>
            <div className="row">
              <button type="button" onClick={() => setConfirming(false)}>
                {t("common.cancel")}
              </button>
              <button type="button" className="danger" onClick={() => void eraseMe()}>
                {t("me.erase")}
              </button>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

function MeHome() {
  const { t } = useI18n();
  const me = useMe();
  const day = useDay();
  const { cards, places, health } = me.row!.data;
  const visits = myVisits();
  return (
    <section className="me">
      <PageHead title={t("me.title")} icon={<UserRound />} />

      <HealthSection health={health} />
      <nav className="hub-links"><InsuranceLink edit /></nav>

      <Section title={t("me.cards")}>
        {cards.length ? (
          <ul className="rows">
            {cards.map((c) => (
              <li key={c.id}>
                <a className="item" href={href("me", "card", c.id)}>
                  <ClipboardList size={22} aria-hidden />
                  <span className="item-text">
                    <span className="item-title">
                      <CardTitle card={c} />
                    </span>
                    <span className="item-sub">{day(c.at)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="muted">{t("me.cardsEmpty")}</p>
            <a className="button" href={href("card")}>
              <ClipboardList size={18} aria-hidden /> {t("home.cardCta")}
            </a>
          </>
        )}
      </Section>

      <Section title={t("me.places")}>
        {places.length ? (
          <ul className="rows">
            {places.map((p) => (
              <li key={p.id} className="me-place">
                <span className="item-text">
                  <span className="item-title" lang="ko">
                    {p.name}
                  </span>
                  {p.nameEn && <span className="item-sub">{p.nameEn}</span>}
                  <span className="item-sub">
                    {p.emergency ? t("places.kind.er") + " · " : ""}
                    {t(("places.kind." + p.kind) as MessageKey)}
                  </span>
                </span>
                <div className="row">
                  <button type="button" onClick={() => openInNaverMap(p)}>
                    <Navigation size={18} aria-hidden /> {t("places.openNaver")}
                  </button>
                  <a className="button" href={googleMapsSearchUrl(`${p.name}, Incheon, South Korea`)} target="_blank" rel="noreferrer">
                    <Navigation size={18} aria-hidden /> {t("places.openGoogle")}
                  </a>
                  {p.phone && (
                    <a className="button" href={"tel:" + p.phone.replace(/[^\d+]/g, "")}>
                      <Phone size={18} aria-hidden /> {t("places.call")}
                    </a>
                  )}
                  <button type="button" onClick={() => void toggleFav(p).catch(() => undefined)}>
                    <Star size={18} className="fav-on" aria-hidden /> {t("places.unfav")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <p className="muted">{t("me.placesEmpty")}</p>
            <a className="button" href={href("places")}>
              <MapPin size={18} aria-hidden /> {t("nav.map")}
            </a>
          </>
        )}
      </Section>

      {visits.length > 0 && (
        <Section title={t("me.visits")}>
          <ul className="rows">
            {visits.map((v) => (
              <li key={v.id}>
                <a className="item" href={href("v", v.id)}>
                  <Send size={20} aria-hidden />
                  <span className="item-text">
                    <span className="item-title" lang="ko">
                      {v.clinic}
                    </span>
                    <span className="item-sub">{day(v.at)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="muted small">{t("me.visitsNote")}</p>
        </Section>
      )}

      <AccountSection />
    </section>
  );
}

/** #/me/card/<id>: 저장한 카드 한 장. 직원에게 그대로 보여 줄 수 있고, 다시 쓰거나 지운다. */
function SavedCardView({ id }: { id: string }) {
  const { t, tk } = useI18n();
  const me = useMe();
  const { set } = useCard();
  const day = useDay();
  const { text } = useIntakeText();
  const [confirming, setConfirming] = useState(false);
  const [review, setReview] = useState(false);
  const c = me.row?.data.cards.find((x) => x.id === id);
  if (!c) return <p className="muted">{t("me.cardsEmpty")}</p>;
  const lang = c.locale as Locale;
  return (
    <section className="card-view">
      <p className="record-date">{t("me.cards")} · {day(c.at)}</p>
      <article className="slip card" lang="ko" dir="ltr" aria-labelledby="saved-card-title">
        <div className="slip-stub">
          <h1 className="card-title" id="saved-card-title">
            <Bilingual k="card.title" />
          </h1>
          <strong lang="ko">과거 기록 · {new Date(c.at).toLocaleDateString("ko-KR")}</strong>
          <p className="lang-line">
            <span>{tk("card.language")}</span>
            <strong>{koreanName(lang)}</strong>
            <span lang={lang}>{nativeName(lang)}</span>
          </p>
        </div>
        <div className="slip-body">
          <CardLines lines={c.lines} />
        </div>
      </article>

      <button
        type="button"
        className="primary wide big-action"
        onClick={() => setReview(true)}
      ><RotateCcw aria-hidden /> {t("me.cardReuse")}</button>
      {review && <div className="confirm" role="group" aria-label={t("me.cardReuse")}>
        <p>{day(c.at)} · {t("me.cardReuseNote")}</p>
        <p>{t("ux.recheck")}</p>
        <div className="row"><button type="button" onClick={() => setReview(false)}>{t("common.cancel")}</button>
          <button type="button" className="primary" disabled={!text} onClick={() => {
            if (!text) return;
            const saved = c.card.flow;
            const sid = text.bank.naru[c.card.main] || c.card.main;
            const start = saved?.main || saved?.mainText ? saved
              : text.bank.symptoms[sid] ? setMain(text.bank, sid, "")
              : setOwnWords(c.card.mainText || c.card.notes, "");
            const flow = { ...start, answers: { ...start.answers }, done: false, cursor: null };
            for (const id of ["G_ONSET", "G_MEDS", "G_DRUG"]) delete flow.answers[id];
            set({ ...emptyCard(), ...c.card, flow, flowLines: [], onset: "", take: "", takeText: "", takeItems: [] });
            go("card");
          }}>{t("common.edit")}</button></div>
      </div>}

      <div className="actions">
        <button type="button" aria-expanded={confirming} onClick={() => setConfirming(!confirming)}>
          <Trash2 size={18} aria-hidden /> {t("common.clear")}
        </button>
      </div>
      {confirming && (
        <div className="confirm" role="alertdialog" aria-label={t("card.clearConfirm")}>
          <p>{t("card.clearConfirm")}</p>
          <div className="row">
            <button type="button" onClick={() => setConfirming(false)}>
              {t("common.cancel")}
            </button>
            <button type="button" className="danger" onClick={() => void removeCard(c.id).then(() => go("me"), () => undefined)}>
              {t("common.clear")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function Me({ route }: { route: string[] }) {
  const { t } = useI18n();
  const me = useMe();
  useEffect(() => {
    if (me.active && route[0] === "favorite" && route[1]) go("places", route[1]);
  }, [me.active, route]);
  const body = !me.ready ? (
    <p className="muted">{t("common.loading")}</p>
  ) : !me.session ? (
    <SignIn />
  ) : !me.row ? (
    <Consent />
  ) : route[0] === "insurance" ? (
    <InsuranceSettings saved={me.row.data.insurance} savedDetails={me.row.data.insuranceDetails} />
  ) : route[0] === "card" && route[1] ? (
    <SavedCardView id={route[1]} />
  ) : (
    <MeHome />
  );
  return (
    <>
      <a className="button" href={href("welcome")}>{t("welcome.setup")}</a>
      {body}
    </>
  );
}
