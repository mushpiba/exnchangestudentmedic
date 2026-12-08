import { useEffect, useState } from "react";
import { useAccount } from "../../clinic/account";
import { PATIENT_LOCALES } from "../../clinic/lang";
import { useClinicLanguages } from "../../clinic/reviewedLanguages";
import type { LanguageRequest } from "../../clinic/server";
import { koreanName, nativeName, type Locale } from "../../i18n/locales";

export function ClinicLanguages() {
  const { server, clinic } = useAccount();
  const published = useClinicLanguages();
  const [requests, setRequests] = useState<LanguageRequest[]>([]);
  const [selected, select] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!server) return;
    let active = true;
    setBusy(true);
    setError("");
    server.languageRequests().then((rows) => { if (active) setRequests(rows); })
      .catch(() => { if (active) setError("신청 내역을 불러오지 못했습니다."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [server, reload]);
  const confirmed = clinic?.mapPlace ? requests.filter((r) => r.status === "approved").map((r) => r.locale) : [];
  const verified = [...new Set([...published, ...confirmed])];
  const options = PATIENT_LOCALES.filter((l) => !verified.includes(l) && !requests.some((r) => r.locale === l && r.status !== "declined"));
  async function submit() {
    if (!server || !options.includes(selected as Locale)) return;
    setBusy(true);
    try {
      await server.requestLanguage(selected as Locale);
      setRequests(await server.languageRequests());
      select("");
    } catch {
      setError("신청 상태를 확인하지 못했습니다. 내역을 다시 확인해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="clinic">
      <h1>직원 응대 언어</h1>
      <section className="settings-group">
        <h2>검수된 언어</h2>
        <p>{verified.map(koreanName).join(" · ") || (busy ? "불러오는 중…" : error ? "검수 내역을 확인할 수 없습니다." : "등록된 언어가 없습니다.")}</p>
      </section>
      <section className="settings-group">
        <h2>언어 추가 신청</h2>
        <p className="muted">직원이 직접 응대할 수 있는 언어를 신청하세요. NARU 확인 후 지도에 표시됩니다.</p>
        <label className="field">
          <span>응대 언어</span>
          <select value={selected} disabled={busy || !!error} onChange={(e) => select(e.target.value)}>
            <option value="">언어 선택</option>
            {options.map((l) => <option key={l} value={l}>{koreanName(l)} · {nativeName(l)}</option>)}
          </select>
        </label>
        <button className="primary" disabled={!selected || busy || !!error} onClick={submit}>추가 신청</button>
        {error && <p role="alert">{error} <button onClick={() => setReload(reload + 1)}>다시 확인</button></p>}
      </section>
      <div aria-live="polite">
        {requests.length > 0 && <section className="settings-group"><h2>신청 내역</h2>
          <ul className="rows">{requests.map((r) => <li key={r.locale}>{koreanName(r.locale)} · {r.status === "pending" ? "검토 중" : r.status === "approved" ? "승인" : "미승인"}</li>)}</ul>
        </section>}
      </div>
    </div>
  );
}
