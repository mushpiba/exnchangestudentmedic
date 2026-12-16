// 알레르기 카드(2026-12-07). 자기 언어로 고르고, 식당·친구에게 또는 약국에서 한국어 카드로 보여 준다.
// 고른 것은 이 기기에만 저장한다.
import { useState } from "react";
import { Check, Pill, ShieldAlert, Utensils } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { ALLERGENS, ALLERGY_SOURCES, HIDDEN, MEDICINE_NAMES, SENTENCES } from "../content/allergy";
import { Notice, PageHead, Section } from "../components/ui";
import { BottomSheet } from "../components/BottomSheet";

type Saved = { ids: string[]; other: string; severe: boolean; epi: boolean };
const KEY = "naru-allergy";

function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && Array.isArray(v.ids)) return { ids: v.ids, other: String(v.other ?? ""), severe: !!v.severe, epi: !!v.epi };
  } catch {
    /* fall through */
  }
  return { ids: [], other: "", severe: true, epi: false };
}

const name = (id: string) => ("allergy." + id) as MessageKey;
const sentence = (id: string) => ("allergy.s." + id) as MessageKey;

export function Allergy() {
  const { t, locale } = useI18n();
  const [saved, setSaved] = useState(load);
  const [show, setShow] = useState<"food" | "pharmacy" | null>(null);
  // Each change reads the latest choice, so quick taps in a row all count.
  const update = (change: (now: Saved) => Partial<Saved>) =>
    setSaved((now) => {
      const next = { ...now, ...change(now) };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  const toggle = (id: string) => update((now) => ({ ids: now.ids.includes(id) ? now.ids.filter((x) => x !== id) : [...now.ids, id] }));
  const chosen = ALLERGENS.filter((a) => saved.ids.includes(a.id));
  const ready = chosen.length > 0 || saved.other.trim().length > 0;

  const chip = (id: string) => {
    const on = saved.ids.includes(id);
    return (
      <button key={id} type="button" className={"allergy-chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => toggle(id)}>
        <span className="chip-box" aria-hidden>
          {on && <Check size={14} />}
        </span>
        {t(name(id))}
      </button>
    );
  };

  const lines = SENTENCES.filter((s) => chosen.length || ["medicine", "call", "epi", "thanks"].includes(s.id)).filter(
    (s) => !s.when || (s.when === "severe" && saved.severe) || (s.when === "epi" && saved.epi) || s.when === show,
  );
  const medicine = [...new Set(chosen.flatMap((a) => MEDICINE_NAMES[a.id] ?? []))];

  return (
    <section className="allergy">
      <PageHead title={t("allergy.title")} intro={t("allergy.intro")} icon={<ShieldAlert />} />
      <Section>
        <label className="allergy-toggle">
          <input type="checkbox" checked={saved.severe} onChange={(e) => update(() => ({ severe: e.target.checked }))} />
          <span>{t("allergy.severe")}</span>
        </label>
        <label className="allergy-toggle">
          <input type="checkbox" checked={saved.epi} onChange={(e) => update(() => ({ epi: e.target.checked }))} />
          <span>{t("allergy.epi")}</span>
        </label>
        {saved.epi && <p className="muted">{t("allergy.epiNote")}</p>}
      </Section>
      <Section title={t("allergy.pick")}>
        <h3 className="allergy-group">{t("allergy.groupLabelled")}</h3>
        <div className="allergy-chips">{ALLERGENS.filter((a) => a.labelled).map((a) => chip(a.id))}</div>
        <h3 className="allergy-group">{t("allergy.groupOther")}</h3>
        <p className="muted">{t("allergy.groupOtherNote")}</p>
        <div className="allergy-chips">{ALLERGENS.filter((a) => !a.labelled).map((a) => chip(a.id))}</div>
        <label className="allergy-other">
          <span>{t("allergy.other")}</span>
          <input type="text" dir="auto" value={saved.other} maxLength={80} placeholder={t("allergy.otherHint")} onChange={(e) => update(() => ({ other: e.target.value }))} />
        </label>
          <small>{t("card.originalNote")}</small>
      </Section>

      <div className={ready ? "allergy-actions ux-preview" : "allergy-actions"}>
        <button type="button" className="primary" disabled={!ready} onClick={() => setShow("food")}>
          <Utensils size={18} aria-hidden /> {t("allergy.showFood")}
        </button>
        <button type="button" disabled={!ready} onClick={() => setShow("pharmacy")}>
          <Pill size={18} aria-hidden /> {t("allergy.showPharmacy")}
        </button>
        {!ready && <p className="muted">{t("allergy.empty")}</p>}
      </div>

      <Notice>{t("allergy.labelNote")}</Notice>

      <details className="hint">
        <summary>{t("guide.sources")}</summary>
        <ul>
          {ALLERGY_SOURCES.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </details>

      {show && (
        <BottomSheet title={<span lang="ko">알레르기 안내</span>} onClose={() => setShow(null)} className="bsheet-full">
          <div className="allergy-card" lang="ko" dir="ltr">
            {saved.other.trim() && <div className="allergy-line">
              <p className="allergy-ko">알레르기 유발 물질 (환자가 작성한 원문)</p>
              <strong dir="auto">{saved.other.trim()}</strong>
            </div>}
            {lines.map((s) => (
              <div key={s.id} className={"allergy-line" + (s.id === "call" ? " is-call" : "")}>
                <p className="allergy-ko">{s.ko}</p>
                {s.id === "medicine" && medicine.length > 0 && <p className="allergy-ko small">예: {medicine.join(", ")}</p>}
                {locale !== "ko-KR" && (
                  <p className="allergy-mine" lang={locale} dir="auto">
                    {t(sentence(s.id))}
                  </p>
                )}
                {s.id === "cannot" && (
                  <ul className="allergy-list">
                    {chosen.map((a) => (
                      <li key={a.id}>
                        <strong>{a.ko}</strong>
                        {locale !== "ko-KR" && (
                          <span lang={locale} dir="auto">
                            {t(name(a.id))}
                          </span>
                        )}
                        {show === "food" && HIDDEN[a.id] && <small>{"숨어 있는 곳: " + HIDDEN[a.id]}</small>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </BottomSheet>
      )}
    </section>
  );
}
