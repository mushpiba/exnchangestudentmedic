// In-app map of clinics, hospitals and pharmacies near campus.
// Facility pins come from the HIRA snapshot and earlier OpenStreetMap records.
import { useEffect, useMemo, useRef, useState } from "react";
import { FacilityIcon } from "./FacilityIcon";
import { FACILITY_SYMBOLS, type FacilitySymbol } from "../content/facility-symbols";
import { BottomSheet } from "./BottomSheet";
import { CalendarOff, ChevronDown, Languages, List, LocateFixed, Map as MapIcon, Navigation, Phone, Star } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { koreanName, nativeName, type Locale } from "../i18n/locales";
import data from "../content/osm-places.json";
import hira from "../content/hira-places.json";
import { useReviewedLanguages } from "../clinic/reviewedLanguages";
import { languageCodes, placeMetadata } from "../content/place-languages";
import { usePlaceExamples } from "../state/placeExamples";
import { schedule, timeLabel, type Hours, type TimeFilter } from "../content/opening-hours";
import { LINKS } from "../content/facilities";
import { romanize } from "../lib/romanize";
import { deptKey } from "../content/symptoms";
import { hospitalDepartments } from "../content/hospital-departments";
import { SCHOOL } from "../content/school";
import { askHere, askHereIfAllowed, useHere } from "../state/here";
import { useSchoolInfo } from "../state/prefs";
import { openInNaverMap } from "../lib/naver";
import { googleMapsSearchUrl } from "../lib/google-maps";
import { createMapCanvas } from "../lib/map-canvas";
import { href } from "../app/router";
import { toggleFav, useMe } from "../patient/account";
import { getServer, seoulDay } from "../clinic/server";
import { CopyText } from "./Copy";
import { groupPins } from "../lib/groupPins";

type Kind = Exclude<FacilitySymbol, "er">;
type Place = { id: string; name: string; nameEn?: string; alias?: string; address?: string; category?: string; departments?: string[]; hours?: Hours; nightChecked?: string; kind: Kind; lat: number; lng: number; emergency?: boolean; phone?: string };
type Filter = "all" | "er" | Kind;

const FILTERS: Filter[] = ["all", "hospital", "clinic", "pharmacy", "er", "dentist", "kmed", "public", "school"];
const filterKey = (f: Filter) => ("places.kind." + f) as MessageKey;
const hiraPlaces = hira.places as unknown as Place[];
const hiraIds = new Set(hiraPlaces.map((p) => p.id));
const facilities = [...hiraPlaces, ...(data.places as Place[]).filter((p) => !hiraIds.has(p.id))];
const latin = new Map(facilities.map((p) => [p.id, p.nameEn || romanize(p.name)]));
const addresses = new Map(facilities.map((p) => [p.id, p.address && romanize(p.address)]));
const areas = ["미추홀구", "제물포구"];
const departmentsByPlace = new Map(hiraPlaces.map((p) => [p.id, hospitalDepartments(p.departments)]));
const timeFilters = ["now", "evening", "sunday", "holiday"] as const;
const allDepartments = [...new Set([...departmentsByPlace.values()].flat())];
const commonDepartments = ["dept.JIM", "dept.JOS", "dept.JOG", "dept.JPD", "dept.JEN"] as const;
const searchable = (value: string) => value.toLowerCase().normalize("NFKC").replace(/\s+/g, "");

const symbolFor = (place: Place): FacilitySymbol => place.emergency ? "er" : place.kind;

function Langs({ meta, all = false, showUnknown = false }: { meta: ReturnType<typeof placeMetadata>; all?: boolean; showUnknown?: boolean }) {
  const { t } = useI18n();
  const langs = meta.languages;
  if (!langs.length) {
    return showUnknown ? <span className="place-langs"><span className="lang-badge unknown">{t("places.languageUnknown")}</span></span> : null;
  }
  const shown = all ? langs : langs.slice(0, 1);
  return (
    <span className="place-langs">
      {meta.languageExample && <small>{t("places.example")}</small>}
      {shown.map((l) => (
        <span className="lang-badge" key={l} lang={l} dir="auto">
          {nativeName(l)}
        </span>
      ))}
      {langs.length > shown.length && <span className="lang-badge more">+{langs.length - shown.length}</span>}
    </span>
  );
}

/** NARU 검수 왕관. 목록에서는 점 둘레를 따라 반시계로 15도 기울여 얹는다(.dot-crown). 색은 한 가지(--crown). */
function CrownMark({ className = "crown-mark" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 12 9" aria-hidden focusable="false">
      <path d="M1 8.2 0.4 2.4 3.4 4.8 6 0.8 8.6 4.8 11.6 2.4 11 8.2Z" />
    </svg>
  );
}

/** 즐겨찾기(2026-12-02). 로그인한 학생의 '내 정보'에 남는다. 로그인 전이면 내 정보로 안내한다. */
function FavButton({ place, on }: { place: Place; on: boolean }) {
  const { t } = useI18n();
  const me = useMe();
  if (!me.active)
    return (
      <>
        <a className="button" aria-label={t("places.favNeedsLogin")} href={href("me", "favorite", place.id)}>
          <Star size={18} aria-hidden /> {t("places.fav")} · {t("auth.signIn")}
        </a>
      </>
    );
  const { id, name, nameEn, kind, lat, lng, phone, emergency } = place;
  return (
    <button type="button" aria-pressed={on} onClick={() => void toggleFav({ id, name, nameEn, kind, lat, lng, phone, emergency }).catch(() => undefined)}>
      <Star size={18} className={on ? "fav-on" : undefined} aria-hidden /> {t(on ? "places.unfav" : "places.fav")}
    </button>
  );
}

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** `preview`: the home screen's map. It stays still so a swipe scrolls the page, and shows dots only (no filters or list). */
export default function PlaceMap({ preview = false, initialPlaceId, department, mode }: {
  preview?: boolean; initialPlaceId?: string; department?: string; mode?: string;
}) {
  const { t, locale } = useI18n();
  const school = useSchoolInfo();
  const { spot: current, state } = useHere();
  const [origin, setOrigin] = useState("auto");
  const district = areas.includes(origin);
  const spot = origin === "auto" ? current : null;
  const here = spot ?? school?.location ?? SCHOOL.location;
  const [nearby, setNearby] = useState<Place[]>([]);
  const [moreKinds, setMoreKinds] = useState(false);
  /** How far a place is, said from whatever we are standing at. */
  const far = (d: number) => {
    const km = d.toFixed(1);
    if (spot) return t("places.fromHere", { km });
    return t("places.fromSchool", { km });
  };
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Awaited<ReturnType<typeof createMapCanvas>>>(null);
  const framed = useRef(false);
  const [filter, setFilter] = useState<Filter>(mode === "er" ? "er" : mode === "night" ? "pharmacy" : "all");
  const firstKind = mode === "er" ? "er" : mode === "night" ? "pharmacy" : null;
  const kinds: Filter[] = firstKind ? [firstKind, ...FILTERS.filter((f) => f !== firstKind)] : FILTERS;
  const availableKinds = kinds.filter((f) => f !== "school" || !!school);
  const visibleKinds = moreKinds ? availableKinds : availableKinds.filter((f, i) => i < 4 || f === filter);
  const [when, setWhen] = useState<TimeFilter | "">(mode === "night" ? "evening" : "");
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (preview) return;
    const tick = () => setClock(Date.now());
    const id = window.setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [preview]);
  const [departments, setDepartments] = useState<MessageKey[]>(department ? [deptKey(department)] : []);
  const [compact, setCompact] = useState(!!department);
  const [expandedDepts, setExpandedDepts] = useState(false);
  const firstDepts = commonDepartments.filter((d) => allDepartments.includes(d));
  const orderedDepts = [...new Set<MessageKey>([...firstDepts, ...allDepartments])];
  const visibleDepts = [...new Set<MessageKey>([...(department ? [deptKey(department)] : []), ...(expandedDepts ? orderedDepts : firstDepts), ...departments])];
  const [lang, setLang] = useState<Locale | "">("");
  const [query, setQuery] = useState("");
  const [mapVisible, setMapVisible] = useState(preview || !!department || mode === "er");
  const [limit, setLimit] = useState(5);
  const [showExamples, setExamples] = usePlaceExamples();
  const examples = import.meta.env.DEV && showExamples;
  const reviewed = useReviewedLanguages();
  const codes = useMemo(() => languageCodes(examples, reviewed), [examples, reviewed]);
  const [selected, setSelected] = useState<Place | null>(null);
  useEffect(() => {
    if (initialPlaceId) setSelected(facilities.find((p) => p.id === initialPlaceId) ?? null);
  }, [initialPlaceId]);
  const selectedMeta = selected && placeMetadata(selected.id, examples, reviewed);
  const me = useMe();
  const favs = useMemo(() => new Set(me.row?.data.places.map((p) => p.id) ?? []), [me.row]);
  // 의원이 NARU에 알린 임시 휴진(2026-12-02, clinic_v3.sql). 오늘 휴진인 자리만 온다. 못 가져오면 아무것도 표시하지 않는다.
  const [closed, setClosed] = useState<Map<string, string>>(() => new Map());
  useEffect(() => {
    if (preview) return;
    let alive = true;
    getServer()
      .then((s) => s.closures())
      .then((list) => alive && setClosed(new Map(list.map((c) => [c.place, c.until]))))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [preview]);
  const closedLabel = (id: string) => {
    const until = closed.get(id);
    if (!until) return "";
    if (until === seoulDay()) return t("places.closedToday");
    // 월 이름은 브라우저에 따라 우즈베크어·카자흐어 등에서 'M12'로 나와서 숫자 날짜를 쓴다.
    return t("places.closedUntil", { date: new Date(until + "T00:00:00").toLocaleDateString(locale) });
  };

  const places = useMemo<Place[]>(() => {
    const campus: Place[] = school
      ? [{ id: "school", name: t(school.name), nameEn: t("school.health"), kind: "school", ...school.location, phone: school.contacts[0].phone }]
      : [];
    return [...campus, ...facilities];
  }, [school, t]);

  const times = useMemo(() => new Map(places.filter((p) => p.hours).map((p) =>
    [p.id, schedule(p.hours, clock, closed.has(p.id))])), [places, clock, closed]);
  const shown = useMemo(() => {
    const list = places
      .filter((p) => !district || p.address?.includes(origin))
      .filter((p) => (filter === "all" ? true : filter === "er" ? p.emergency : p.kind === filter))
      .filter((p) => departments.length === 0 || departments.some((d) => departmentsByPlace.get(p.id)?.includes(d)))
      .filter((p) => !when || times.get(p.id)?.[when])
      .filter((p) => !lang || placeMetadata(p.id, examples, reviewed).languages.includes(lang))
      .filter((p) => !query.trim() || [p.name, p.alias, latin.get(p.id), p.address, addresses.get(p.id), t(filterKey(p.kind)), ...(departmentsByPlace.get(p.id) ?? []).map((k) => t(k))].some((value) => value && searchable(value).includes(searchable(query))));
    return list.map((p) => ({ ...p, distance: km(here, p) })).sort((a, b) => a.distance - b.distance);
  }, [places, district, origin, filter, departments, lang, here, query, examples, reviewed, when, times, t]);
  const week = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + i))));
  const sunday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4)));
  const previewPins = preview ? shown.slice(0, 30) : shown;

  // No school means no campus to stand at, so ask the phone. Only those who already said yes are asked
  // without being asked: for everyone else nothing happens until they press the button.
  useEffect(() => {
    if (!school) askHereIfAllowed();
  }, [school]);

  // Create the map only while visible; release it when the user returns to the list.
  useEffect(() => {
    if (!box.current || !mapVisible) { setMap(null); return; }
    const abort = new AbortController();
    let canvas: typeof map = null;
    void createMapCanvas(box.current, here, preview, abort.signal).then((created) => {
      if (abort.signal.aborted) {
        created?.destroy();
        return;
      }
      canvas = created;
      setMap(created);
    });
    return () => {
      abort.abort();
      canvas?.destroy();
    };
  }, [preview, mapVisible]);

  // The position arrives a moment after the map is drawn. When it does, the map moves there and frames
  // the places around it again.
  useEffect(() => {
    if (!map) return;
    framed.current = false;
    map.setView(here, 15);
  }, [map, here.lat, here.lng]);

  useEffect(() => {
    framed.current = false;
    setLimit(5);
  }, [departments, lang, filter, when, query, origin]);

  // Draw the markers for the current filter.
  useEffect(() => {
    if (!map) return;
    map.draw([
      ...(spot ? [{ ...spot, radius: 7, border: "#ffffff", weight: 3, color: "#087f73" }] : []),
      ...groupPins(previewPins, preview ? 0 : 0.035).map((group) => {
        const p = group[0];
        const count = group.length > 1 ? group.length : undefined;
        return {
          lat: p.lat, lng: p.lng, count,
          symbol: count ? undefined : symbolFor(p),
          label: count ? String(count) : p.name,
          radius: count ? 16 : preview || filter === "all" ? 10 : 13,
          border: "#ffffff", weight: 2, color: FACILITY_SYMBOLS[symbolFor(p)].ink,
          onSelect: () => count ? setNearby(group) : setSelected(p),
        };
      }),
    ]);
    // First draw: frame the nearest places instead of the campus alone, so the dots are on screen.
    if (!framed.current && shown.length === 1) {
      framed.current = true;
      map.setView(shown[0], 16);
    } else if (!framed.current && shown.length > 1) {
      framed.current = true;
      map.fit(shown.slice(0, 12));
    }
  }, [map, shown, preview, school, spot]);

  const placeTime = (a: number, b: number) => timeLabel(a) + "–" + timeLabel(b) + (b > 1440 ? " (+1)" : "");
  const parentDept = department === "JOM" ? "JDT" : department?.startsWith("JG") ? "JGS" : "JIM";
  const select = (p: Place) => {
    setSelected(p);
    if (mapVisible) map?.setView(p, 17);
  };

  return (
    <div className="place-map-wrap">
      {examples && !preview && <div className="ux-demo">{t("places.example")} · {t("places.examplesNote")}</div>}
      {!preview && !school && !spot && <p className="map-note">{t("ux.pilot")} · Incheon · {t(SCHOOL.name)}</p>}
      {!preview && (
        <>
          {compact && department ? (
            <div className="dept-focus">
              <strong>{t(deptKey(department))}</strong>
              <button type="button" onClick={() => setCompact(false)}>{t("common.edit")}</button>
            </div>
          ) : <>
          <label className="search">
            <input type="search" name="place-search" autoComplete="off" aria-label={t("places.search")} placeholder={t("places.search")} value={query}
              onChange={(e) => { setQuery(e.target.value); setLimit(5); setSelected(null); }} />
          </label>
          <div className="ux-origin">
            <select aria-label={t("places.title")} value={district ? origin : spot ? "auto" : "school"}
              onChange={(e) => { setOrigin(e.target.value); setSelected(null); }}>
              <option value="school">{t(school?.name ?? SCHOOL.name)}</option>
              {current && <option value="auto">{t("places.here")}</option>}
              {areas.map((area) => <option key={area} value={area}>{area} · {romanize(area)}</option>)}
            </select>
            <button type="button" aria-label={t("places.useLocation")} disabled={state === "asking"}
              onClick={() => { setOrigin("auto"); askHere(); }}><LocateFixed size={18} aria-hidden /><span>{t("places.here")}</span></button>
          </div>
          <div className="ux-fast">
            {(["er", "pharmacy", "public"] as const).map((kind) => <button type="button" key={kind} className={kind === "er" ? "er-filter" : ""}
              onClick={() => { setFilter(kind); setWhen(kind === "pharmacy" ? "evening" : ""); setQuery(""); setLang(""); setDepartments([]); }}>
              <FacilityIcon kind={kind} size={17} />
              <span>{t(filterKey(kind))} {kind === "pharmacy" && <span className="fast-time">{t("places.evening")}</span>}</span>
            </button>)}
          </div>
          <div className={"map-cats ux-kinds" + (visibleKinds.length === 4 ? " basic" : "")} role="group" aria-label={t("places.mapTitle", { school: spot ? t("places.here") : school ? t(school.name) : "Incheon" })}>
            {visibleKinds.map((f) => (
              <button key={f} type="button" className={f === "er" ? "er-filter" : undefined} aria-pressed={filter === f} onClick={() => { setFilter(f);
                if (f === "er" || f === "school") setWhen("");
                if (!["clinic", "hospital"].includes(f)) setDepartments([]);
                setLimit(5); setSelected(null); }}>
                {f !== "all" && <FacilityIcon kind={f} size={18} />}
                {t(filterKey(f))}
              </button>
            ))}
            <button type="button" aria-expanded={moreKinds} aria-label={t(moreKinds ? "common.close" : "common.more")} onClick={() => setMoreKinds(!moreKinds)}>
              {moreKinds ? t("common.close") : <bdi>+{availableKinds.length - visibleKinds.length}</bdi>}
              <ChevronDown size={16} aria-hidden />
            </button>
          </div>
          </>}
          {filter !== "er" && filter !== "school" && <div className="map-cats map-times">
            {timeFilters.map((key) => (
              <button type="button" key={key} aria-pressed={when === key}
                onClick={() => setWhen(when === key ? "" : key)}>{key === "sunday" ? sunday : key === "holiday" ? t("places.publicHoliday") : t(key === "now" ? "places.now" : "places.evening")}</button>
            ))}
          </div>}
          {!compact && (filter === "hospital" || filter === "clinic" || (mode === "departments" && filter === "all") || departments.length > 0) && (
            <div className="hospital-depts" role="group" aria-label={t("places.deptPick")}>
              <div className="dept-heading"><strong>{t("places.deptPick")}</strong>
                <button type="button" className="quiet" aria-expanded={expandedDepts} onClick={() => setExpandedDepts(!expandedDepts)}>
                  {t(expandedDepts ? "common.close" : "common.more")}
                </button>
              </div>
              <div className="map-cats dept-options">
                <button type="button" aria-pressed={!departments.length} onClick={() => { setDepartments([]); setLimit(5); setSelected(null); }}>{t("common.all")}</button>
                {visibleDepts.map((d) => <button type="button" key={d} aria-pressed={departments.includes(d)} onClick={() => {
                  setDepartments((current) => current.includes(d) ? current.filter((key) => key !== d) : [...current, d]);
                  setLimit(5);
                  setSelected(null);
                }}>{t(d)}</button>)}
              </div>
            </div>
          )}
          {!compact && codes.length > 0 ? (
            <div className="map-cats map-langs" role="group" aria-label={t("places.speaks")}>
              <span className="cats-label">
                <Languages size={16} aria-hidden /> {t("places.speaks")}
              </span>
              <button type="button" aria-pressed={lang === ""} onClick={() => setLang("")}>
                {t("places.kind.all")}
              </button>
              {codes.map((l) => (
                <button key={l} type="button" lang={l} dir="auto" aria-pressed={lang === l} onClick={() => setLang(lang === l ? "" : l)}>
                  {nativeName(l)}
                </button>
              ))}
            </div>
          ) : null}
          {!spot && state === "off" && <p className="map-note">{t("places.locationOff")}</p>}
          {when && <p className="hours-note">{t("places.timetable")} · {hira.hoursChecked}</p>}
          <div className="map-results-head">
            <div className="place-origin">
              {compact && <span>{spot ? t("places.here") : t(school?.name ?? SCHOOL.name)}</span>}
              <bdi dir="ltr">{mapVisible ? shown.length : Math.min(limit, shown.length) + " / " + shown.length}</bdi>
            </div>
            <div className="map-view-switch" role="group" aria-label={t("places.title")}>
              <button type="button" aria-pressed={!mapVisible} onClick={() => setMapVisible(false)}><List size={17} aria-hidden />{t("places.showList")}</button>
              <button type="button" aria-pressed={mapVisible} onClick={() => setMapVisible(true)}><MapIcon size={17} aria-hidden />{t("places.showMap")}</button>
            </div>
          </div>
        </>
      )}
      {!preview && shown.length === 0 && <div className="feed-empty">
        <p>{t("places.noMatch")}</p>
        <p>Incheon · 미추홀구 · 제물포구</p>
        {department && !allDepartments.includes(deptKey(department)) && departments.includes(deptKey(department)) &&
          <a className="button" href={href("places", "departments", parentDept)}>
            <MapIcon size={16} aria-hidden /> {t(deptKey(parentDept))}
          </a>}
        <button type="button" onClick={() => {
          setOrigin("auto"); setCompact(false); setFilter("all"); setWhen(""); setLang(""); setDepartments([]); setQuery("");
        }}>{t("common.clear")}</button>
      </div>}
      <div hidden={!mapVisible} className={preview ? "place-map preview" : "place-map"} ref={box} role="region" aria-label={t("places.mapTitle", { school: spot ? t("places.here") : school ? t(school.name) : "Incheon" })} data-map-provider={map?.provider} />
      {mapVisible && (!preview || map?.provider === "naver") && (
        <p className="map-note map-source">

          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · {data.fetchedAt}
        </p>
      )}

      {!!nearby.length && <BottomSheet title={t("places.title") + " · " + nearby.length} onClose={() => setNearby([])}>
        {nearby.map((p) => <button className="wide" type="button" key={p.id} onClick={() => { setNearby([]); select(p); }}>
          <FacilityIcon kind={symbolFor(p)} size={18} /><span lang="ko">{p.name}</span>{locale !== "ko-KR" && latin.get(p.id)}
        </button>)}
      </BottomSheet>}
      {selected && selectedMeta && (
        <BottomSheet title={<span lang="ko">{selected.name}</span>} onClose={() => setSelected(null)} key={selected.id}>
        <article className="place-card">
          <div className="place-card-head">
            {locale !== "ko-KR" && latin.get(selected.id) && <span lang="en">{latin.get(selected.id)}</span>}
            <span className="place-kind">
              <FacilityIcon kind={symbolFor(selected)} size={18} /> {selected.emergency && <span className="er-label">{t("places.kind.er")} · </span>}
              {t(filterKey(selected.kind))}{!district && (school || spot) && " · " + far(km(here, selected))}
            </span>
            {selected.address && <p className="place-address" lang="ko">{selected.address}</p>}
            {selected.address && <div className="ux-address">
              <CopyText value={selected.name + " " + selected.address} />
              <details><summary>{t("common.show")} · Taxi</summary><strong lang="ko" dir="ltr">기사님, 여기로 가 주세요.<br />{selected.name}<br />{selected.address}</strong></details>
            </div>}
            <details className="hours-detail"><summary>{t("places.callToConfirm")}</summary>
              <strong lang="ko" dir="ltr">오늘 운영하시나요? 몇 시까지 접수할 수 있나요? {koreanName(locale)}로 안내받거나 통역을 이용할 수 있을까요?</strong>
            </details>
            {closedLabel(selected.id) && (
              <span className="place-closed">
                <CalendarOff size={16} aria-hidden /> {closedLabel(selected.id)}
              </span>
            )}
            {filter !== "er" && selected.hours && <details className="hours-detail" open={!!when || !!initialPlaceId}>
              <summary>{t("places.timetable")}{times.get(selected.id)?.now && " · " + t("places.openUntil", { time: times.get(selected.id)!.until })}</summary>
              <dl>{[1,2,3,4,5,6,0,7].map((d) => selected.hours?.[d] && (
                <div key={d}><dt>{week[d] ?? t("places.publicHoliday")}</dt>
                  <dd dir="ltr">{selected.hours[d].map(([a,b]) => placeTime(a, b)).join(" / ")}</dd></div>
              ))}</dl>
              <p>{selected.nightChecked ?? hira.hoursChecked} · {t("places.callToConfirm")}</p>
            </details>}
            {!!departmentsByPlace.get(selected.id)?.length && <details className="hours-detail">
              <summary>{t("places.deptPick")}</summary>
              <p>{departmentsByPlace.get(selected.id)?.map((key) => t(key)).join(" · ")}</p>
            </details>}
            <Langs meta={selectedMeta} all showUnknown={selected.kind !== "school"} />
            {selectedMeta.checked && (
              <span className="place-checked">
                <CrownMark /> {t("places.checked")}
                {selectedMeta.date ? " · " + t("places.checkedAt", { date: selectedMeta.date }) : " · " + t("places.example")}
              </span>
            )}
          </div>
          {closedLabel(selected.id) && <p className="muted">{t("places.closedNote")}</p>}
          {selected.kind !== "school" && !hiraIds.has(selected.id) && <p className="muted">{t("places.osmOnly")}</p>}
          <div className="place-sheet-actions">
            <button type="button" className="primary" onClick={() => openInNaverMap(selected)}>
              <Navigation size={18} aria-hidden /> {t("places.openNaver")}
            </button>
            <a className="button" href={googleMapsSearchUrl([selected.name, selected.address ?? "Incheon, South Korea"].join(", "))} target="_blank" rel="noreferrer">
              <Navigation size={18} aria-hidden /> {t("places.openGoogle")}
            </a>
            {selected.phone && (
              <a className="button" href={"tel:" + selected.phone.replace(/[^\d+]/g, "")}>
                <Phone size={18} aria-hidden /> {t("places.call")}
              </a>
            )}
            <FavButton place={selected} on={favs.has(selected.id)} />
          </div>
        </article>
        </BottomSheet>
      )}

      {!preview && !mapVisible && <ul className="rows place-list">
        {shown.slice(0, limit).map((p) => {
          const meta = placeMetadata(p.id, examples, reviewed);
          return (
          <li key={p.id}>
            <button type="button" className="item" onClick={() => select(p)} aria-pressed={selected?.id === p.id}>
              <span className="dot-wrap" aria-hidden>
                <span className="facility-icon" style={{ color: FACILITY_SYMBOLS[symbolFor(p)].ink }}><FacilityIcon kind={symbolFor(p)} /></span>
                {meta.checked && <CrownMark className="dot-crown" />}
              </span>
              <span className="item-text">
                <span className="item-title" lang="ko">
                  {p.name}
                </span>
                {locale !== "ko-KR" && latin.get(p.id) && <span className="item-sub" lang="en">{latin.get(p.id)}</span>}
                {meta.checked && <span className="sr-only">{t("places.checked")} {meta.checkedExample && t("places.example")}</span>}
                {favs.has(p.id) && <span className="sr-only">{t("places.fav")}</span>}
                <span className="item-sub">
                  {p.emergency && <span className="er-label">{t("places.kind.er")} · </span>}
                  {t(filterKey(p.kind))}{!district && (school || spot) && " · " + far(p.distance)}
                </span>
                {filter !== "er" && (!when || when === "now") && times.get(p.id)?.now && <span className="hours-active">{t("places.timetable")} · {t("places.openUntil", { time: times.get(p.id)!.until })}</span>}
                {when === "evening" && <span className="hours-active" dir="ltr">
                  {times.get(p.id)?.slots.filter(([, end]) => end > 1080).map(([a, b]) => placeTime(a, b)).join(" / ")}
                </span>}
                {(when === "holiday" || when === "sunday") && <span className="hours-active" dir="ltr">
                  {p.hours?.[when === "holiday" ? 7 : 0]?.map(([a,b]) => placeTime(a, b)).join(" / ")}
                </span>}
                {!hiraIds.has(p.id) && p.kind !== "school" && <span className="item-sub">{t("places.osmOnly")}</span>}
                {closedLabel(p.id) && <span className="place-closed">{closedLabel(p.id)}</span>}
              </span>
              {favs.has(p.id) && <Star size={18} className="fav-on fav-mark" aria-hidden />}
              <Langs meta={meta} />
            </button>
          </li>
        ); })}
      </ul>}
      {!preview && !mapVisible && shown.length > limit && <button type="button" onClick={() => setLimit(limit + 5)}>{t("common.more")}</button>}
      {!preview && filter === "er" && <a className="button" href={LINKS.emergency} target="_blank" rel="noreferrer">{t("places.erFinder")} ↗</a>}
      {!preview && filter === "pharmacy" && when && !shown.length && <a className="button" href={LINKS.nightPharmacy} target="_blank" rel="noreferrer">{t("places.nightPharmacy")} ↗</a>}
      {!preview && <div className="map-note">
        {when && <p>{t("places.callToConfirm")}</p>}
        <a href="https://www.data.go.kr/data/15051059/fileData.do" target="_blank" rel="noreferrer">{t("places.hiraSource", { date: hira.asOf })}</a>
        {" · "}<a href="https://www.data.go.kr/data/15000736/openapi.do" target="_blank" rel="noreferrer">NEMC · {t("places.kind.hospital")}</a>
        {" · "}<a href="https://www.data.go.kr/data/15000576/openapi.do" target="_blank" rel="noreferrer">NEMC · {t("places.kind.pharmacy")}</a>
        {" · "}<a href="https://www.michuhol.go.kr/clinic/content.do?sq=1731" target="_blank" rel="noreferrer" lang="ko">미추홀구 공공심야약국</a>
      </div>}
      {!preview && <details className="map-verification">
        <summary>{t("places.verificationTitle")}</summary>
        <p>{t("places.verificationLegend")}</p>
        {import.meta.env.DEV && <label className="check"><input type="checkbox" checked={examples} onChange={(e) => { setExamples(e.target.checked); setLang(""); setLimit(5); }} />{t("places.example")}</label>}
        {examples && <p>{t("places.examplesNote")}</p>}
      </details>}
      {!preview && map?.provider === "osm" && <p className="map-note">{t("places.mapNote", { date: data.fetchedAt })}</p>}
    </div>
  );
}
