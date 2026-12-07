// 한국 첫 건강 준비(2026-12-07). 해야 하는 것과 권하는 것을 나누고, 끝낸 것은 표시해 둔다(이 기기에만).
import { Check, ChevronRight, ShieldCheck } from "lucide-react";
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
      <PageHead title={t("cont.arrivalTitle")} intro={t("arrival.intro")} icon={<ShieldCheck />} />
      <div className="arrival-progress">
        <span className="continue-bar" aria-hidden>
          <span style={{ width: Math.round((count / ARRIVAL.length) * 100) + "%" }} />
        </span>
        <span>{t("cont.arrivalSub", { done: count, left: ARRIVAL.length - count })}</span>
      </div>
      <ol className="arrival-list">
        {ARRIVAL.map((s) => {
          const on = done.includes(s.id);
          return (
            <li key={s.id} className={on ? "done" : ""}>
              <button type="button" className="arrival-tick" aria-pressed={on} aria-label={t(arrivalTitle(s.id))} onClick={() => toggleArrival(s.id)}>
                {on && <Check size={18} aria-hidden />}
              </button>
              <div className="arrival-text">
                <span className={"arrival-tag" + (s.required ? " must" : "")}>{t(s.required ? "arrival.required" : "arrival.recommended")}</span>
                <strong>{t(arrivalTitle(s.id))}</strong>
                <p>{t(arrivalBody(s.id))}</p>
                {s.to && (
                  <a className="row-link" href={href(...s.to)}>
                    {t("arrival.open")} <ChevronRight className="flip" size={16} aria-hidden />
                  </a>
                )}
                {s.sources.length > 0 && (
                  <p className="arrival-src">
                    {t("common.source")}:{" "}
                    {s.sources.map((src, i) => (
                      <span key={src.url}>
                        {i > 0 && " · "}
                        <a href={src.url} target="_blank" rel="noreferrer">
                          {src.label}
                        </a>
                      </span>
                    ))}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="disclaimer">{t("arrival.disclaimer")}</p>
    </section>
  );
}
