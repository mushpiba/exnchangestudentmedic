// 한국 첫 건강 준비(2026-12-07). 해야 하는 것과 권하는 것을 나누고, 끝낸 것은 표시해 둔다(이 기기에만).
import { ChevronDown, ChevronRight, ShieldCheck } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { ARRIVAL, arrivalBody, arrivalTitle } from "../content/arrival";
import { toggleArrival, useArrivalDone } from "../state/arrival";
import { PageHead } from "../components/ui";

export function Arrival() {
  const { t } = useI18n();
  const done = useArrivalDone();
  const count = ARRIVAL.filter((s) => done.includes(s.id)).length;
  return (
    <section className="arrival">
      <PageHead title={t("cont.arrivalTitle")} icon={<ShieldCheck />} />
      <div className="arrival-progress">
        <span className="continue-bar" aria-hidden>
          <span style={{ width: Math.round((count / ARRIVAL.length) * 100) + "%" }} />
        </span>
        <span>{t("cont.arrivalSub", { done: count, left: ARRIVAL.length - count })}</span>
      </div>
      {([["ux.arrival", ["arc", "nhis"]], ["info.life", ["id", "pay", "mmr", "allergy", "places"]], ["ux.departure", ["trip"]]] as const).map(([title, ids]) => (
        <section className="arrival-group" key={title}>
          <h2>{t(title)}</h2>
          <ul className="arrival-list">
            {ARRIVAL.filter((s) => (ids as readonly string[]).includes(s.id)).map((s) => (
              <li key={s.id} className={done.includes(s.id) ? "done" : undefined}>
                <label className="arrival-tick">
                  <input type="checkbox" checked={done.includes(s.id)} aria-label={t(arrivalTitle(s.id))}
                    onChange={() => toggleArrival(s.id)} />
                </label>
                <details className="arrival-text">
                  <summary><span><small>{t(s.required ? "arrival.required" : "arrival.recommended")} · </small>{t(arrivalTitle(s.id))}</span><ChevronDown size={18} aria-hidden /></summary>
                  {s.id === "arc" && <p>Residence Card (ARC) · 외국인등록증</p>}
                  <p>{t(arrivalBody(s.id))}</p>
                  {s.to && <a className="row-link" href={href(...s.to)}>{t("arrival.open")} <ChevronRight className="flip" size={16} aria-hidden /></a>}
                  {s.sources.map((source) => <a className="arrival-src" key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.label}</a>)}
                </details>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <details className="hint"><summary>{t("guide.sources")}</summary><p className="disclaimer">{t("arrival.disclaimer")}</p></details>
    </section>
  );
}
