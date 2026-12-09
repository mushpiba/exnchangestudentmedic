import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { FacilityIcon } from "./FacilityIcon";
import { FACILITY_SYMBOLS, type FacilitySymbol } from "../content/facility-symbols";
import { useI18n, type MessageKey } from "../i18n";
import { href } from "../app/router";
import { SCHOOL } from "../content/school";
import { useSchoolInfo } from "../state/prefs";
import { useHere } from "../state/here";

type Row = { id: string; name: string; kind: FacilitySymbol; emergency?: boolean; lat: number; lng: number };

/** Real directory entries only. Opening hours and spoken languages are not inferred. */
export function NowPlaces() {
  const { t } = useI18n();
  const school = useSchoolInfo();
  const { spot } = useHere();
  const here = spot ?? school?.location ?? SCHOOL.location;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    import("../content/hira-places.json")
      .then((data) => { if (live) setRows(data.places as Row[]); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [attempt]);
  const nearby = useMemo(() => (rows ?? [])
    .map((p) => ({ ...p, km: Math.hypot((p.lat - here.lat) * 111, (p.lng - here.lng) * 88) }))
    .sort((a, b) => a.km - b.km).slice(0, 3), [rows, here.lat, here.lng]);

  return (
    <section className="now-places" aria-labelledby="now-title">
      <div className="section-head">
        <h2 id="now-title">{t("places.title")}</h2>
        <a href={href("places")}>{t("common.more")}<ChevronRight className="flip" size={16} aria-hidden /></a>
      </div>
      <p className="now-sub">{spot ? t("places.mapTitle") : t((school ?? SCHOOL).name)}</p>
      {failed ? <button type="button" onClick={() => setAttempt((n) => n + 1)}>{t("common.retry")}</button> : rows === null ? (
        <p className="muted" role="status">{t("common.loading")}</p>
      ) : (
        <ul className="now-list">
          {nearby.map((p) => (
            <li key={p.id}>
              <a href={href("places", p.id)} className="now-row">
                <span className="facility-icon" style={{ color: FACILITY_SYMBOLS[p.emergency ? "er" : p.kind].ink }}>
                  <FacilityIcon kind={p.emergency ? "er" : p.kind} />
                </span>
                <span className="now-text">
                  <span className="now-name" lang="ko">{p.name}</span>
                  <span className="now-meta">
                    {p.emergency && <span className="er-label">{t("places.kind.er")} · </span>}
                    {t(("places.kind." + p.kind) as MessageKey)} · {t(spot ? "places.fromHere" : "places.fromSchool", { km: p.km.toFixed(1) })}
                  </span>
                </span>
                <ChevronRight className="flip chev" size={20} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
