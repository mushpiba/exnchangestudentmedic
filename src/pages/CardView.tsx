import { useState } from "react";
import { BookmarkCheck, BookmarkPlus, BookOpen, Check, ChevronDown, ChevronRight, ClipboardCheck, ClipboardList, Info, MapPin, Maximize2, Pencil, Trash2 } from "lucide-react";
import { useI18n } from "../i18n";
import { useIntakeText } from "../intake/text";
import { remainingSteps } from "../intake/sequence";
import { go, href } from "../app/router";
import { useCard } from "../state/card";
import { CardLines } from "../components/CardLines";
import { Bilingual, Notice } from "../components/ui";
import { CostEstimate } from "../components/CostEstimate";
import { InsuranceLink } from "../components/Insurance";
import { departmentsFor, deptKey } from "../content/symptoms";
import { CONDITIONS, conditionsFor } from "../content/conditions";
import { saveCard, useMe } from "../patient/account";

/** 로그인한 학생은 카드를 '내 정보'에 저장한다(2026-12-02). 로그인 전이면 내 정보로 안내한다. */
function SaveToMe() {
  const { t, locale } = useI18n();
  const { card, lines } = useCard();
  const me = useMe();
  const [savedSig, setSavedSig] = useState("");
  const [failed, setFailed] = useState(false);
  const sig = JSON.stringify(lines);
  if (!me.ready) return null;
  if (!me.active)
    return (
      <div className="save-to-me">
        <a className="button wide" href={href("me")}>
          <BookmarkPlus size={18} aria-hidden /> {t("card.saveToMe")}
        </a>
        <p className="muted small">{t("card.saveNeedsLogin")}</p>
      </div>
    );
  if (savedSig === sig)
    return (
      <div className="save-to-me">
        <a className="button wide" href={href("me")}>
          <BookmarkCheck size={18} aria-hidden /> {me.test ? t("ux.demo") : t("card.savedToMe")}
        </a>
      </div>
    );
  return (
    <div className="save-to-me">
      <button
        type="button"
        className="wide"
        onClick={async () => {
          setFailed(false);
          try {
            await saveCard(card, lines, locale);
            setSavedSig(sig);
          } catch {
            setFailed(true);
          }
        }}
      >
        <BookmarkPlus size={18} aria-hidden /> {t("card.saveToMe")}
      </button>
      {failed && (
        <p className="account-note" role="alert">
          {t("me.saveFailed")}
        </p>
      )}
    </div>
  );
}

/** Fullscreen and wake lock must start inside the tap that opens the show mode. */
export async function enterShowMode() {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: "hide" });
  } catch {
    /* iOS Safari: no fullscreen API for pages; the layout still fills the screen */
  }
  go("card", "show");
}

export function CardView() {
  const { t, locale, rtl } = useI18n();
  const { card, lines, reset, set } = useCard();
  const [hint, showHint] = useState(() => {
    try { return !localStorage.getItem("naru-quick-intro"); } catch { return true; }
  });
  const dismiss = () => {
    showHint(false);
    try { localStorage.setItem("naru-quick-intro", "1"); } catch { /* Private browsing. */ }
  };
  const { text } = useIntakeText();
  const more = card.flow.quick && card.flow.done && text ? remainingSteps(text.bank, card.flow) : 0;
  const [confirming, setConfirming] = useState(false);

  if (!lines.length)
    return (
      <section className="empty">
        <ClipboardList size={40} aria-hidden />
        <h1>{t("intake.title")}</h1>
        <p>{t("card.empty")}</p>
        <a className="button primary" href={href("card")}>
          {t("home.cardCta")}
        </a>
      </section>
    );

  const depts = card.depts.length ? card.depts : card.main ? departmentsFor(card.main) : [];
  const related = card.main ? conditionsFor(card.main) : [];

  // This is the student's preview. ShowMode still renders every line, at staff size.
  const pinned = lines.filter((l) => l.danger || l.note ||
    ["card.chief", "card.notes", "card.associated", "card.onset", "card.allergy", "card.meds", "card.pregnancy"].includes(l.label) && !l.labelIt);
  const extra = lines.filter((l) => !pinned.includes(l));
  if (!pinned.length) pinned.push(extra.shift()!);
  return (
    <section className="card-view">
      <article className="slip card" lang="ko" dir="ltr" aria-labelledby="card-title">
        <div className="slip-stub">
          <h1 className="card-title" id="card-title">
            <Bilingual k="card.title" />
          </h1>
          <Check className="card-check" size={24} aria-hidden />
        </div>
        <div className="slip-body">
          <CardLines lines={pinned} />
          {extra.length > 0 && <details className="card-fold">
            <summary lang={locale} dir={rtl ? "rtl" : "ltr"}>{t("common.more")} ({extra.length}) <ChevronDown size={18} aria-hidden /></summary>
            <CardLines lines={extra} />
            <p className="staff-note">
              <Info size={16} aria-hidden />
              <Bilingual k="card.staffNote" />
            </p>
          </details>}
        </div>
      </article>

      <button type="button" className="primary wide big-action" onClick={enterShowMode}>
        <Maximize2 aria-hidden /> {t("card.show")}
      </button>
      {more > 0 && <div className="card-extend">
        {hint && <p>{t("card.quickHint")}</p>}
        <small className="muted">{t("common.optional")}</small>
        <div>
          <button type="button" onClick={() => {
            dismiss();
            set({ flow: { ...card.flow, quick: false, done: false, cursor: null } });
            go("card");
          }}>{t("intake.resume", { n: more })} <ChevronRight className="flip" size={16} aria-hidden /></button>
          {hint && <button type="button" className="ghost" onClick={dismiss}>{t("common.skip")}</button>}
        </div>
      </div>}

      <div className="actions">
        <a className="button" href={href("card")}>
          <Pencil size={18} aria-hidden /> {t("common.edit")}
        </a>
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
            <button
              type="button"
              className="danger"
              onClick={() => {
                reset();
                go("home");
              }}
            >
              {t("common.clear")}
            </button>
          </div>
        </div>
      )}

      <section className="section card-depts">
        {depts.length > 0 && <h2>{t("card.deptHint")}</h2>}
        <ul className="rows">
          {depts.map((d) => (
            <li key={d}>
              <a className="item" href={href("places", "departments", d)}>
                <MapPin size={18} aria-hidden /><span className="item-text"><Bilingual k={deptKey(d)} /></span>
                <ChevronRight className="flip" size={18} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <div className="row">
          <a className="button" href={href("places")}>
            <MapPin size={18} aria-hidden /> {t("card.findPlace")}
          </a>
          <a className="button" href={href("info", "bring")}>
            <ClipboardCheck size={18} aria-hidden /> {t("bring.title")}
          </a>
        </div>
      </section>

      <details className="card-fold">
        <summary>{t("insurance.title")} · {t("cost.title")} <ChevronDown size={18} aria-hidden /></summary>
        <nav className="hub-links"><InsuranceLink /></nav>
        <CostEstimate emergency={lines.some((l) => l.danger)} />
      </details>

      {related.length > 0 && (
        <details className="card-fold">
          <summary>{t("nav.info")} <ChevronDown size={18} aria-hidden /></summary>
          <ul className="link-list">
            {related.map((id) => (
              <li key={id}>
                <a href={href("card", "info", id)}>
                  <BookOpen size={18} aria-hidden /> {t(CONDITIONS[id].name)}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      <SaveToMe />
      <Notice>{t("card.sessionNote")}</Notice>
    </section>
  );
}
