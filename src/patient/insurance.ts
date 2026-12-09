export const COVERAGE = ["nhis", "school", "private", "none", "unknown"] as const;
export type Coverage = (typeof COVERAGE)[number];

export const NAMED_PLANS = ["school", "private"] as const;
export type NamedPlan = (typeof NAMED_PLANS)[number];
export type PlanDetails = Partial<Record<NamedPlan, { provider: string; name: string }>>;

export function readPlanDetails(plans: Coverage[], value: unknown): PlanDetails {
  if (!value || typeof value !== "object") return {};
  const result: PlanDetails = {};
  for (const plan of NAMED_PLANS) {
    const entry = (value as PlanDetails)[plan];
    if (!plans.includes(plan) || !entry) continue;
    const provider = typeof entry.provider === "string" ? entry.provider.trim().slice(0, 80) : "";
    const name = typeof entry.name === "string" ? entry.name.trim().slice(0, 80) : "";
    if (provider || name) result[plan] = { provider, name };
  }
  return result;
}

export function readCoverage(value: unknown): Coverage[] {
  if (!Array.isArray(value)) return [];
  const plans = COVERAGE.filter((kind) => kind !== "none" && kind !== "unknown" && value.includes(kind));
  if (plans.length) return plans;
  return value.includes("none") ? ["none"] : value.includes("unknown") ? ["unknown"] : [];
}

export function toggleCoverage(current: Coverage[], kind: Coverage): Coverage[] {
  if (current.includes(kind)) return current.filter((item) => item !== kind);
  return kind === "none" || kind === "unknown" ? [kind] : readCoverage([...current, kind]);
}
