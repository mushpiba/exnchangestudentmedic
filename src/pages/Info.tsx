import { useState } from "react";
import { AlertTriangle, BookOpen, ChevronDown, ChevronRight, ClipboardCheck, ClipboardList, MessageCircleMore, ShieldAlert, ShieldCheck, Siren } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { href } from "../app/router";
import { CONDITIONS, FLAGS, careKey, flagKey, otcKey, summaryKey } from "../content/conditions";
import { deptKey, symptomKey } from "../content/symptoms";
import { Bilingual, CallButton, Notice, PageHead, Section } from "../components/ui";
import { PhraseOverlay } from "../components/PhraseOverlay";
import { GuideHome } from "./Guide";
import { InsuranceGuide, InsuranceLink } from "../components/Insurance";

const STEPS = ["book", "bring", "reception", "consult", "pay", "pharmacy"];

/** How a visit to a Korean clinic goes, start to finish. Nothing about it is school business -- it is
 *  the same six steps for every student -- so it sits with the rest of the guide. */
function FirstVisit() {
  const { t } = useI18n();
  const [say, setSay] = useState<MessageKey | null>(null);
  return (
    <Section title={t("campus.firstVisit")} id="first-visit">
      <ol className="visit-steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <span className="num" aria-hidden>
              {i + 1}
            </span>
            <div>
              <strong>{t(("campus.step." + s) as MessageKey)}</strong>
              <p>{t(("campus.step." + s + ".body") as MessageKey)}</p>
              <div className="row">
                <button type="button" className="say" onClick={() => setSay(("campus.step." + s + ".say") as MessageKey)}>
                  <MessageCircleMore size={16} aria-hidden /> {t("campus.sayThis")}
                </button>
                {s === "bring" && (
                  <a className="button" href={href("info", "bring")}>
                    <ClipboardCheck size={16} aria-hidden /> {t("bring.title")}
                  </a>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {say && <PhraseOverlay phrase={say} kind="say" onClose={() => setSay(null)} />}
    </Section>
  );
}

export function FlagList({ flags }: { flags: string[] }) {
  const { t } = useI18n();
  const emergency = flags.filter((f) => FLAGS[f] === "emergency");
  const urgent = flags.filter((f) => FLAGS[f] === "urgent");
  return (
    <div className="flags">
      {emergency.length > 0 && (
        <div className="flag-group emergency">
          <h3>
            <Siren size={18} aria-hidden /> {t("info.emergencyList")}
          </h3>
          <ul>
            {emergency.map((f) => (
              <li key={f}>{t(flagKey(f))}</li>
            ))}
          </ul>
          <CallButton number="119" label={t("emergency.call119")} tone="danger" />
          {emergency.includes("selfHarm") && <CallButton number="109" label={t("emergency.call109")} />}
        </div>
      )}
      {urgent.length > 0 && (
        <div className="flag-group urgent">
          <h3>
            <AlertTriangle size={18} aria-hidden /> {t("info.urgentList")}
          </h3>
          <ul>
            {urgent.map((f) => (
              <li key={f}>{t(flagKey(f))}</li>
            ))}
          </ul>
          <a className="button" href={href("places")}>
            {t("card.findPlace")}
          </a>
        </div>
      )}
    </div>
  );
}

/** One condition. It lives in the symptom-card tab (#/card/info/<id>): a student who reads about a
 *  cough is a tap away from filling in the card for it, and the card sends them back here. */
export function Condition({ id }: { id: string }) {
  const { t } = useI18n();
  const c = CONDITIONS[id];
  return (
    <article className="condition">
      <PageHead title={t(c.name)} intro={t(summaryKey(id))} icon={<BookOpen />} />
      <Section title={t("info.symptoms")}>
        <ul className="sym-links">
          {c.symptoms.map((s) => (
            <li key={s}>
              <a href={href("card", s)}>{t(symptomKey(s))}</a>
            </li>
          ))}
        </ul>
        <p className="muted small">{t("info.pickSymptom")}</p>
        <a className="button primary" href={href("card")}>
          <ClipboardList size={18} aria-hidden /> {t("intake.heardOther")}
        </a>
      </Section>
      <Section title={t("info.selfCare")}>
        <ul className="checks">
          {c.care.map((k) => (
            <li key={k}>{t(careKey(k))}</li>
          ))}
        </ul>
      </Section>
      <Section title={t("info.redFlags")}>
        <FlagList flags={c.flags} />
      </Section>
      <Section title={t("info.relatedDept")}>
        <ul className="dept-list">
          {c.depts.map((d) => (
            <li key={d}>
              <a href={href("places", "departments", d)}><Bilingual k={deptKey(d)} /> <ChevronRight size={16} aria-hidden /></a>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t("info.otc")}>
        {c.otc.length ? (
          <>
            <ul className="tags">
              {c.otc.map((o) => (
                <li key={o}>{t(otcKey(o))}</li>
              ))}
            </ul>
            <p className="muted small">{t("otc.definition")}</p>
            <a className="button" href={href("meds")}>
              {t("home.medsCta")}
            </a>
          </>
        ) : (
          <p>{t("info.noOtc")}</p>
        )}
      </Section>
      <Notice>
        {t("disclaimer.notDiagnosis")} {t("info.reviewed")}
      </Notice>
    </article>
  );
}

/** The seventeen conditions. This list belongs to the symptom-card tab: looking up what you have and
 *  writing the card for it are one errand, and splitting them across two tabs made it two. It opens
 *  folded, because seventeen conditions unfolded push the card itself off the top of the screen. */
export function ConditionList() {
  const { t } = useI18n();
  return (
    <details className="conditions-fold">
      <summary>
        <span>{t("guide.conditions")}</span>
        <ChevronDown className="fold-ic" size={20} aria-hidden />
      </summary>
      <p className="muted">{t("info.intro")}</p>
      <ul className="condition-list">
        {Object.entries(CONDITIONS).map(([cid, c]) => (
          <li key={cid}>
            <a href={href("card", "info", cid)}>
              <span>
                <strong>{t(c.name)}</strong>
                <small>{t(summaryKey(cid))}</small>
              </span>
              <ChevronRight className="flip" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Info({ id, action }: { id?: string; action?: string }) {
  const { t } = useI18n();
  if (id === "insurance") return <section className="info"><InsuranceGuide action={action} /></section>;
  if (id === "first-visit") return <div className="info"><FirstVisit /></div>;
  if (id === "articles") return <div className="info"><GuideHome /></div>;
  if (id === "flags") return <div className="info"><Section title={t("info.redFlags")}><FlagList flags={Object.keys(FLAGS)} /><CallButton number="1345" label={t("emergency.call1345")} /></Section></div>;
  return (
    <section className="info">
      <PageHead title={t("guide.title")} />
      <nav className="hub-links" aria-label={t("guide.title")}>
        <InsuranceLink />
        {([
          ["first-visit", "campus.firstVisit", ClipboardList],
          ["articles", "guide.columns", BookOpen],
          ["compare", "guide.compare", ShieldCheck],
          ["flags", "info.redFlags", Siren],
        ] as const).map(([to, label, Icon]) => <a key={to} href={href("info", to)}><Icon size={22} aria-hidden /><span>{t(label)}</span><ChevronRight className="flip" size={20} aria-hidden /></a>)}
      </nav>
      <Section title={t("info.life")}>
        <div className="primary-actions grouped">
          <a className="action2" href={href("info", "allergy")}>
            <span className="icon-box">
              <ShieldAlert size={20} aria-hidden />
            </span>
            <span className="a2-text">
              <span className="a2-title">{t("allergy.title")}</span>
              <span className="a2-sub">{t("allergy.rowSub")}</span>
            </span>
            <ChevronRight className="flip chev" size={20} aria-hidden />
          </a>
          <a className="action2" href={href("info", "arrival")}>
            <span className="icon-box">
              <ShieldCheck size={20} aria-hidden />
            </span>
            <span className="a2-text">
              <span className="a2-title">{t("cont.arrivalTitle")}</span>
              <span className="a2-sub">{t("arrival.rowSub")}</span>
            </span>
            <ChevronRight className="flip chev" size={20} aria-hidden />
          </a>
        </div>
      </Section>
    </section>
  );
}
