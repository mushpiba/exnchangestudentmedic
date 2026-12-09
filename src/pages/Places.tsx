import { Suspense, lazy } from "react";
import { ChevronRight, MapPin, MessagesSquare, Moon, Phone, Siren } from "lucide-react";
import { useI18n } from "../i18n";
import { nativeName } from "../i18n/locales";
import { go, href, useRoute } from "../app/router";
import { CATEGORY_DEPTS, deptKey } from "../content/symptoms";
import { LINKS, OFFICIAL, QUICK_DEPTS, mapSearch, type Facility } from "../content/facilities";
import { SCHOOL } from "../content/school";
import { useHere } from "../state/here";
import { useSchoolInfo } from "../state/prefs";
import { openNaverSearch } from "../lib/naver";
import { googleMapsSearchUrl } from "../lib/google-maps";
import { Chip, Out, PageHead } from "../components/ui";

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
  const { t, tk } = useI18n();
  const route = useRoute();
  const school = useSchoolInfo();
  const { spot } = useHere();
  const at = spot ?? school?.location ?? SCHOOL.location;
  const requested = route[2];
  const dept = QUICK_DEPTS.includes(requested) || Object.values(CATEGORY_DEPTS).some((codes) => codes.includes(requested)) ? requested : "JIM";
  const choices = QUICK_DEPTS.includes(dept) ? QUICK_DEPTS : [dept, ...QUICK_DEPTS];
  const deptName = t(deptKey(dept));
  const googleQuery = school || !spot ? t((school ?? SCHOOL).name) + " " + deptName : deptName;
  return (
    <section className="places">
      <PageHead title={t(route[1] === "departments" ? "places.deptPick" : route[1] === "official" ? "places.official" : "places.title")} />

      {route[1] !== "departments" && route[1] !== "official" && <>
      <div>
        <Suspense fallback={<div className="map-loading" role="status">{t("common.loading")}</div>}>
          <PlaceMap initialPlaceId={route[1]} />
        </Suspense>
      </div>
      <nav className="hub-links">
        <a href={href("places", "departments")}><MapPin size={20} aria-hidden /><span>{t("places.deptPick")}</span><ChevronRight className="flip" size={18} aria-hidden /></a>
        <a href={href("places", "official")}><Phone size={20} aria-hidden /><span>{t("places.official")}</span><ChevronRight className="flip" size={18} aria-hidden /></a>
        <a href={href("community","review")}><MessagesSquare size={20} aria-hidden /><span>{t("places.reviews")}</span><ChevronRight className="flip" size={18} aria-hidden /></a>
      </nav>
      </>}
      {route[1] === "departments" && <div>
        <div className="choices place-depts">
          {choices.map((d) => (
            <Chip key={d} on={dept === d} onClick={() => go("places", "departments", d)}>
              {t(deptKey(d))}
            </Chip>
          ))}
        </div>
        {/* Naver's own search is what finds the rest; all this screen can do is aim it. The app scheme
            takes no coordinates, so the school's name goes in the words; the web map is framed on campus.
            With no school there is no name to put in the words, and Naver's own app searches around the
            phone by itself -- which is where we wanted to look anyway. */}
        <p className="place-search-note">{t("places.mapSearch", { dept: deptName })}</p>
        <div className="place-provider-actions">
          <button
            type="button"
            className="button primary"
            onClick={() => openNaverSearch(school ? tk(school.name) + " " + tk(deptKey(dept)) : tk(deptKey(dept)), at)}
          >
            <MapPin size={18} aria-hidden /> {t("places.openNaver")}
          </button>
          <Out className="button" href={googleMapsSearchUrl(googleQuery)}>
            <MapPin size={18} aria-hidden /> {t("places.openGoogle")}
          </Out>
        </div>
        <details className="hint">
          <summary>{t("places.which")}</summary>
          <p>{t("places.whichBody")}</p>
          <a className="button" href={href("card")}>
            {t("home.cardCta")}
          </a>
        </details>
      </div>}

      {!route[1] && <div className="link-tiles">
        <Out className="tile" href={LINKS.nightPharmacy}>
          <Moon aria-hidden /> {t("places.nightPharmacy")}
        </Out>
        <Out className="tile danger" href={LINKS.emergency}>
          <Siren aria-hidden /> {t("places.erFinder")}
        </Out>
      </div>}

      {route[1] === "official" && <div>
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
