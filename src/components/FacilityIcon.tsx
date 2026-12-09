import { FACILITY_SYMBOLS, type FacilitySymbol } from "../content/facility-symbols";

export function FacilityIcon({ kind, size = 22 }: { kind: FacilitySymbol; size?: number }) {
  return <svg data-facility={kind} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
    focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={FACILITY_SYMBOLS[kind].path} />
  </svg>;
}
