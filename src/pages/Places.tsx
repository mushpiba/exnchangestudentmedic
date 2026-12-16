import { Suspense, lazy, useEffect, useRef } from "react";
import { ChevronRight, MapPin, MessagesSquare, Moon, Phone, Siren } from "lucide-react";
import { useI18n } from "../i18n";
import { nativeName } from "../i18n/locales";
import { href, useRoute } from "../app/router";
import { CONDITIONS } from "../content/conditions";
import { CATEGORY_DEPTS } from "../content/symptoms";
import { LINKS, OFFICIAL, QUICK_DEPTS, mapSearch, type Facility } from "../content/facilities";
import { googleMapsSearchUrl } from "../lib/google-maps";
import { Out, PageHead } from "../components/ui";

// The map library loads only when this tab opens.
const PlaceMap = lazy(() => import("../components/PlaceMap"));

function FacilityRow({ f }: { f: Facility }) {
  const { t } = useI18n();
  const known = f.languages.reception.length + f.languages.consult.length > 0;
  return (
    <article className="facility">
      <strong lang="ko">{f.ko}</strong>
      <span lang="en">{f.en}</span>
      <small lang="ko">{f.address}</small>
      {known ? (
        <dl className="langs-by-role">
          <dt>{t("places.reception")}</dt>
          <dd>{f.languages.reception.map(nativeName).join(", ")}</dd>
          <dt>{t("places.consult")}</dt>
          <dd>{f.languages.consult.map(nativeName).join(", ")}</dd>
          {f.verifiedAt && <dd className="muted">{t("places.statusVerified", { date: f.verifiedAt })}</dd>}
        </dl>
      ) : (
        <span className="status unknown">{t("places.statusUnknown")}</span>
      )}
      <div className="row place-actions">
        <a className="button" href={href("places", f.placeId)}><MapPin size={16} aria-hidden /> {t("places.timetable")}</a>
        <a className="button" href={"tel:" + f.phone}>
          <Phone size={16} aria-hidden /> {f.phone}
        </a>
        <Out className="button" href={mapSearch(f.ko)}>
          <MapPin size={16} aria-hidden /> {t("places.openNaver")}
        </Out>
        <Out className="button" href={googleMapsSearchUrl(`${f.ko}, ${f.address}`)}>
          <MapPin size={16} aria-hidden /> {t("places.openGoogle")}
        </Out>
      </div>
    </article>
  );
}

export function Places() {
  const { t } = useI18n();
  const [, mode, requested] = useRoute();
  const department = mode === "departments" && (QUICK_DEPTS.includes(requested) || Object.values(CONDITIONS).some((c) => c.depts.includes(requested)) ||
    Object.values(CATEGORY_DEPTS).some((codes) => codes.includes(requested))) ? requested : undefined;
  const isPlaceId = !["official", "night", "er", "departments"].includes(mode);
  const offset = useRef(0);
  useEffect(() => {
    if (mode || !offset.current) return;
    const frame = requestAnimationFrame(() => { window.scrollTo(0, offset.current); offset.current = 0; });
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  return (
    <section className="places">
      <PageHead title={t(mode === "departments" ? "places.deptPick" : mode === "official" ? "places.official" : "places.title")} />

      <div hidden={mode === "official"}>
      <div>
        <Suspense fallback={<div className="map-loading" role="status">{t("common.loading")}</div>}>
          <PlaceMap key={[mode === "official" ? "" : mode, department].join("/")} initialPlaceId={isPlaceId ? mode : undefined} mode={mode} department={department} />
        </Suspense>
      </div>
      <nav className="hub-links">
        {mode !== "departments" && <a href={href("places", "departments")}><MapPin size={20} aria-hidden /><span>{t("places.deptPick")}</span><ChevronRight className="flip" size={18} aria-hidden /></a>}
        <a onClick={() => { offset.current = window.scrollY; }} href={href("places", "official")}><Phone size={20} aria-hidden /><span>{t("places.official")}</span><ChevronRight className="flip" size={18} aria-hidden /></a>
        <a href={href("community","review")}><MessagesSquare size={20} aria-hidden /><span>{t("places.reviews")}</span><ChevronRight className="flip" size={18} aria-hidden /></a>
      </nav>
      </div>

      {mode === "official" && <div>
        <p className="muted">{t("places.callToConfirm")}</p>
        {OFFICIAL.map((f) => (
          <FacilityRow key={f.phone} f={f} />
        ))}
        <Out href={LINKS.incheonGuide}>
          {t("common.source")} · 인천광역시
        </Out>
      </div>}
    </section>
  );
}
