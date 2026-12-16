import { useState } from "react";
import { Wallet } from "lucide-react";
import { useI18n } from "../i18n";
import { useMe } from "../patient/account";
import { COSTS_CHECKED, ER_MINOR_SHARE, clinicFee } from "../content/costs";

const won = (n: number) => "₩" + n.toLocaleString("en-US");

export function CostEstimate({ emergency }: { emergency?: boolean }) {
  const { t } = useI18n();
  const plans = useMe().row?.data.insurance ?? [];
  const [comparison, setInsured] = useState<boolean | null>(null);
  const insured = comparison ?? (plans.includes("nhis") ? true : plans.includes("none") ? false : null);
  const [visit, setVisit] = useState<"first" | "again">("first");
  const estimate = clinicFee(visit);

  return (
    <section className="section cost-estimate">
      <h2>
        <Wallet size={20} aria-hidden /> {t("cost.title")}
      </h2>
      <p className="ix-hint">{t("cost.lead")}</p>

      <div className="cost-switches">
        <strong>{t("insurance.nhis")}</strong>
      {insured === null && <p className="ix-hint">{t("staff.q.insurance")}</p>}
        <div className="ix-seg two" role="group" aria-label={t("insurance.nhis")}>
          <button type="button" aria-pressed={insured === true} onClick={() => setInsured(true)}>
            {t("cost.insured")}
          </button>
          <button type="button" aria-pressed={insured === false} onClick={() => setInsured(false)}>
            {t("cost.uninsured")}
          </button>
        </div>
        {insured && <div className="ix-seg two" role="group" aria-label={t("cost.title")}>
          {(["first", "again"] as const).map((kind) =>
            <button key={kind} type="button" aria-pressed={visit === kind} onClick={() => setVisit(kind)}>
              {t(kind === "first" ? "cost.first" : "cost.again")}
            </button>
          )}
        </div>}
      </div>

      {insured && <>
        <p className="cost-mine">
          <span>{t("cost.mine")}</span>
          <strong dir="ltr">{won(estimate.mine)}</strong>
        </p>
        <dl className="cost-split">
          <dt>{t("cost.title")}</dt><dd dir="ltr">{won(estimate.total)}</dd>
          <dt>{t("cost.byInsurance")}</dt><dd dir="ltr">{won(estimate.insurance)}</dd>
        </dl>
      </>}
      {insured === false && <p className="ix-hint">{t("cost.selfPay")}</p>}
      {emergency && <p className="flag danger">{t("cost.erNote", { n: Math.round(ER_MINOR_SHARE * 100) })}</p>}
      <p className="disclaimer">{t("cost.disclaimer", { date: COSTS_CHECKED })}</p>
      <details className="hint">
        <summary>{t("common.source")}</summary>
        <a href="https://www.korea.kr/news/policyNewsView.do?newsId=148967170" target="_blank" rel="noreferrer" lang="ko">정책브리핑 · 의원 진찰료</a>
        <br />
        <a href="https://www.hira.or.kr/dummy.do?pgmid=HIRAA030056020110" target="_blank" rel="noreferrer" lang="ko">건강보험심사평가원 · 외래 본인부담률</a>
      </details>
    </section>
  );
}
