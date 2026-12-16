import { useState } from "react";
import { ChevronRight, ClipboardList, MapPin, ShieldCheck, ShieldPlus } from "lucide-react";
import { go, href } from "../app/router";
import { LINKS } from "../content/facilities";
import { INSURERS, INSURER_DIRECTORY } from "../content/insurers";
import { CostEstimate } from "./CostEstimate";
import { Bring } from "../pages/Bring";
import { useI18n, type MessageKey } from "../i18n";
import { saveInsurance, useMe } from "../patient/account";
import { COVERAGE, NAMED_PLANS, readPlanDetails, toggleCoverage, type Coverage, type NamedPlan, type PlanDetails } from "../patient/insurance";
import { useSchoolInfo } from "../state/prefs";
import { Chip, Out, PageHead } from "./ui";

const label: Record<Coverage, MessageKey> = {
  nhis: "insurance.nhis", school: "insurance.school", private: "insurance.private",
  none: "cost.uninsured", unknown: "common.unknown",
};

export function InsuranceLink({ edit = false }: { edit?: boolean }) {
  const { t } = useI18n();
  const plans = useMe().row?.data.insurance ?? [];
  return <a href={edit ? href("me", "insurance") : href("info", "insurance")}>
    <ShieldPlus size={22} aria-hidden />
    <span className="item-text"><span>{t("insurance.title")}</span>
      {plans.length > 0 && <span className="item-sub">{plans.map((plan) => t(label[plan])).join(" · ")}</span>}
    </span>
    <ChevronRight className="flip" size={20} aria-hidden />
  </a>;
}

function ProviderSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t, locale } = useI18n();
  return <label className="field">
    <span>{t("insurance.provider")}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t("common.skip")} / {t("common.unknown")}</option>
      {INSURERS.map((p) => <option value={p.id} key={p.id}>{locale === "ko-KR" ? p.ko : p.en + " · " + p.ko}</option>)}
    </select>
  </label>;
}

export function InsuranceSettings({ saved, savedDetails }: { saved: Coverage[]; savedDetails: PlanDetails }) {
  const { t } = useI18n();
  const [details, setDetails] = useState(savedDetails);
  function update(plan: NamedPlan, field: "provider" | "name", value: string) {
    setDetails((current) => ({ ...current, [plan]: { provider: "", name: "", ...current[plan], [field]: value } }));
  }
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function save() {
    setBusy(true);
    setFailed(false);
    try {
      await saveInsurance(draft, readPlanDetails(draft, details));
      go("me");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return <section className="me">
    <PageHead title={t("insurance.title")} intro={t("insurance.saveHint")} />
    <fieldset disabled={busy}>
      <legend>{t("common.optional")}</legend>
      <div className="choices">{COVERAGE.map((plan) =>
        <Chip key={plan} on={draft.includes(plan)} onClick={() => setDraft((prev) => toggleCoverage(prev, plan))}>{t(label[plan])}</Chip>
      )}</div>
    </fieldset>
    {NAMED_PLANS.filter((plan) => draft.includes(plan)).map((plan) => <fieldset className="insurance-details" key={plan} disabled={busy}>
      <legend>{t(label[plan])} · {t("common.optional")}</legend>
      <ProviderSelect value={details[plan]?.provider ?? ""} onChange={(id) => update(plan, "provider", id)} />
      <label className="field">
        <span>{t("insurance.customName")}</span>
        <input dir="auto" maxLength={80} value={details[plan]?.name ?? ""} onChange={(e) => update(plan, "name", e.target.value)} />
      </label>
    </fieldset>)}
    {failed && <p className="account-note" role="alert">{t("me.saveFailed")}</p>}
    <div className="row">
      <button className="primary" type="button" disabled={busy} onClick={save}>{t("common.save")}</button>
      <button type="button" disabled={busy} onClick={() => go("me")}>{t("common.cancel")}</button>
    </div>
  </section>;
}

const tasks = [
  { id: "coverage", title: "ux.cover", icon: ShieldCheck },
  { id: "documents", title: "insurance.docs", icon: ClipboardList },
  { id: "claims", title: "insurance.desk", icon: MapPin },
] as const;

export function InsuranceGuide({ action }: { action?: string }) {
  const { t, locale } = useI18n();
  const me = useMe();
  const school = useSchoolInfo();
  const saved = me.row?.data.insurance ?? [];
  const details = me.row?.data.insuranceDetails ?? {};
  const task = tasks.find((item) => item.id === action);
  const [lookup, setLookup] = useState("");
  const providerIds = NAMED_PLANS.map((k) => details[k]?.provider).filter(Boolean);
  const providers = INSURERS.filter((p) => providerIds.includes(p.id) || lookup === p.id);
  const planNames = NAMED_PLANS.flatMap((k) => {
    const policy = details[k];
    if (!policy) return [];
    const provider = INSURERS.find((p) => p.id === policy.provider);
    return [[t(label[k]), provider && (locale === "ko-KR" ? provider.ko : provider.en), policy.name].filter(Boolean).join(" · ")];
  });
  if (!task) return <>
    <PageHead title={t("insurance.title")} />
    {planNames.map((name) => <p className="muted" dir="auto" key={name}>{name}</p>)}
    <nav className="hub-links">{tasks.map(({ id, title, icon: Icon }) =>
      <a key={id} href={href("info", "insurance", id)}><Icon size={22} aria-hidden /><span>{t(title)}</span><ChevronRight className="flip" size={20} aria-hidden /></a>
    )}</nav>
    <details className="card-fold">
      <summary>{t("cost.title")} <ChevronRight className="flip" size={18} aria-hidden /></summary>
      <CostEstimate />
    </details>
    <a className="button" href={href("me", "insurance")}>{t("me.title")} · {t("insurance.title")}</a>
  </>;

  return <>
    <PageHead title={t(task.title)} />
    {task.id === "coverage" && <>
      {(saved.includes("nhis") || !saved.length || saved.includes("unknown")) && <article className="info-card">
        <h2>{t("insurance.nhis")}</h2><p>{t("insurance.nhisBody")}</p><Out href={LINKS.nhis}>{t("insurance.nhisLink")}</Out>
      </article>}
      {saved.includes("none") && <p>{t("insurance.noneTip")}</p>}
    </>}
    {task.id === "documents" && <Bring documentsOnly />}
    {(saved.includes("school") || (school && (!saved.length || saved.includes("unknown")))) && <article className="info-card">
      <h2>{t("insurance.school")}</h2>
      {(task.id === "coverage" || !school) && <p>{t("insurance.schoolBody")}</p>}
        <details className="hours-detail"><summary>{t("campus.sayThis")}</summary>
          <strong lang="ko" dir="ltr">제가 학교 단체보험에 가입되어 있나요? 보험사와 보험 이름, 보장 내용, 청구 방법을 알려 주세요.</strong>
        </details>
      {school && <Out href={school.international}>{t("insurance.inha", { school: t(school.name) })}</Out>}
    </article>}
    {planNames.length > 0 && <p className="muted" dir="auto">{planNames.join(" / ")}</p>}
    {(!providerIds.length || NAMED_PLANS.some((p) => saved.includes(p) && !details[p]?.provider)) &&
      <div className="insurance-details"><ProviderSelect value={lookup} onChange={setLookup} /></div>}
    {providers.map((p) => <article className="info-card" key={p.id}>
      <h2>{locale === "ko-KR" ? p.ko : p.en}</h2>
      <div className="link-chips">
        <Out href={p[task.id] ?? p.site}>{t(p[task.id] ? task.title : "insurance.website")}</Out>
        <a href={"tel:" + p.phone} dir="ltr">{p.phone}</a>
      </div>
    </article>)}
    <Out href={INSURER_DIRECTORY}>{t("insurance.directory")}</Out>
  </>;
}
