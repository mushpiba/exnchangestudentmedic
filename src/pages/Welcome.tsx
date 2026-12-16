import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronRight, GraduationCap, MinusCircle, Stethoscope, Users } from "lucide-react";
import { useI18n } from "../i18n";
import { LOCALES } from "../i18n/locales";
import { SCHOOLS } from "../content/school";
import { setAudience, setSchool, useAudience, useSchool, type Audience, type SchoolChoice } from "../state/prefs";
import { Tick } from "../components/ui";
import { NaruMark } from "../components/art";
import { enter } from "../lib/motion";

export function Welcome({ onDone, start = 1 }: { onDone: (audience: Audience) => void; start?: 1 | 3 }) {
  const { t, locale, rtl, setLocale } = useI18n();
  const saved = useSchool();
  const savedAudience = useAudience();
  const [step, setStep] = useState<1 | 2 | 3>(start);
  const [who, setWho] = useState<Audience | null>(savedAudience);
  const [school, setChoice] = useState<SchoolChoice | null>(saved);
  const mine = { lang: locale, dir: rtl ? "rtl" : "ltr" } as const;
  const total = who === "student" ? 3 : 2;
  const content = useRef<HTMLDivElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step) {
      enter(content.current, step > previousStep.current ? "fwd" : "back");
      content.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    previousStep.current = step;
  }, [step]);

  const pickWho = (choice: Audience) => {
    setWho(choice);
    if (choice !== "clinic") return setStep(2);
    setAudience("clinic");
    onDone("clinic");
  };

  const finish = () => {
    const choice = who === "student" ? school : "none";
    if (!choice || !who) return;
    setSchool(choice);
    setAudience(who);
    onDone(who);
  };

  return (
    <div className="welcome" {...mine}>
      <header className="welcome-top">
        <span className="brand" dir="ltr" aria-label="NARU">
          <NaruMark />
          <span className="brand-word" aria-hidden>
            NARU
          </span>
        </span>
        {step === 1 ? (
          <select className="start-language" aria-label={t("common.language")} value={locale} onChange={(e) => void setLocale(e.target.value as typeof locale)}>
            {LOCALES.map((l) => <option key={l.code} lang={l.code} value={l.code}>{l.native}</option>)}
          </select>
        ) : <span className="step-count" dir="ltr">{t("intake.step", { n: step, total })}</span>}
      </header>
      {step > 1 && <div className="welcome-progress" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <span key={i} className={i < step ? "complete" : ""} />)}
      </div>}
      <div ref={content} className="welcome-content">
      {step === 1 ? (
        <section aria-labelledby="welcome-title">
            <h1 id="welcome-title" tabIndex={-1}>{t("welcome.setup")}</h1>
          <div className="welcome-schools" role="group" aria-labelledby="welcome-title">
            {(
              [
                  { id: "student", Icon: GraduationCap, label: "ux.student" },
                  { id: "resident", Icon: Users, label: "ux.patient" },
                  { id: "clinic", Icon: Stethoscope, label: "ux.staff" },
                ] as const
              ).map(({ id, Icon, label }) => (
              <button
                key={id}
                type="button"
                className="audience-option"
                onClick={() => pickWho(id)}
              >
                <span className="icon-box">
                  <Icon size={22} aria-hidden />
                </span>
                  <span className="option-text">{t(label)}{id === "clinic" && <small lang="ko">한국어</small>}</span>
                <ChevronRight className="flip chev" size={20} aria-hidden />
              </button>
            ))}
          </div>
        </section>
      ) : step === 2 ? (
        <section aria-labelledby="welcome-title">
          <h1 id="welcome-title" tabIndex={-1}>{t("welcome.langTitle")}</h1>
          <div className="choices welcome-langs" role="group" aria-labelledby="welcome-title">
            {LOCALES.map((l) => (
              <button
                key={l.code}
                type="button"
                className="chip"
                aria-pressed={l.code === locale}
                lang={l.code}
                dir={l.rtl ? "rtl" : "ltr"}
                onClick={() => setLocale(l.code)}
              >
                <Tick />
                <span className="chip-label">
                  <span className="hl">{l.native}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="welcome-actions">
            <button type="button" onClick={() => setStep(1)}>
              <ArrowLeft className="flip" size={20} aria-hidden />
              {t("common.back")}
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => (who === "student" ? setStep(3) : finish())}
            >
              {who === "student" ? t("common.next") : t("welcome.start")}
              <ArrowRight className="flip" size={20} aria-hidden />
            </button>
          </div>
        </section>
      ) : (
        <section aria-labelledby="welcome-title">
          <h1 id="welcome-title" tabIndex={-1}>{t("welcome.schoolTitle")}</h1>
          <p className="muted">{t("welcome.schoolSub")}</p>
          <div className="welcome-schools" role="group" aria-labelledby="welcome-title">
            {SCHOOLS.map((s) => (
              <button key={s.id} type="button" className="chip school-option" aria-pressed={school === s.id} onClick={() => setChoice(s.id)}>
                <Tick />
                <span className="icon-box">
                  <GraduationCap size={22} aria-hidden />
                </span>
                <span className="option-text">
                  <span className="chip-label">
                    <span className="hl">{t(s.name)}</span>
                  </span>
                  <small>{t(s.city)}</small>
                </span>
              </button>
            ))}
            <button type="button" className="chip school-option" aria-pressed={school === "none"} onClick={() => setChoice("none")}>
              <Tick />
              <span className="icon-box">
                <MinusCircle size={22} aria-hidden />
              </span>
              <span className="option-text">
                <span className="chip-label">
                  <span className="hl">{t("welcome.noSchool")}</span>
                </span>
              </span>
            </button>
          </div>
          <div className="welcome-actions">
            <button type="button" onClick={() => setStep(2)}>
              <ArrowLeft className="flip" size={20} aria-hidden />
              {t("common.back")}
            </button>
            <button type="button" className="primary" disabled={!school} onClick={finish}>
              {t("welcome.start")}
              <ArrowRight className="flip" size={20} aria-hidden />
            </button>
          </div>
        </section>
      )}
      </div>
    </div>
  );
}
