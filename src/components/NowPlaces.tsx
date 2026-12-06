import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Clock } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { nativeName } from "../i18n/locales";
import { href } from "../app/router";
import { EXAMPLE_IDS, exampleAt, openUntil } from "../content/place-languages";
import { SCHOOL } from "../content/school";
import { useSchoolInfo } from "../state/prefs";

type Row = { id: string; name: string; kind: string; lat: number; lng: number };

/**
 * 홈의 "지금 갈 수 있는 곳"(2026-12-06). 지금 열려 있는 곳만, 내 언어로 응대하는 곳 → NARU 검수 → 가까운 순.
 * 영업시간·응대 언어·검수는 아직 예시 데이터뿐이라 항상 '예시' 표시를 단다.
 */
export function NowPlaces() {
  const { t, locale } = useI18n();
  const school = useSchoolInfo();
  const here = school?.location ?? SCHOOL.location;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [now, setNow] = useState(() => new Date());

  // 장소 목록은 지도와 같은 파일이라 홈 첫 화면을 무겁게 하지 않도록 나중에 불러온다.
  useEffect(() => {
    let live = true;
    Promise.all([import("../content/hira-places.json"), import("../content/osm-places.json")]).then(([hira, osm]) => {
      const all = [...(hira.places as Row[]), ...(osm.places as Row[])];
      live && setRows(EXAMPLE_IDS.map((id) => all.find((p) => p.id === id)).filter((p): p is Row => !!p));
    });
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);

  const open = useMemo(() => {
    if (!rows) return [];
    const km = (p: Row) => Math.hypot((p.lat - here.lat) * 111, (p.lng - here.lng) * 88);
    return rows
      .map((p) => ({ ...p, ex: exampleAt(p.id), until: openUntil(exampleAt(p.id).hours, now), km: km(p) }))
      .filter((p) => p.until)
      .sort((a, b) => Number(b.ex.languages.includes(locale)) - Number(a.ex.languages.includes(locale)) || Number(b.ex.checked) - Number(a.ex.checked) || a.km - b.km)
      .slice(0, 4);
  }, [rows, now, here, locale]);

  return (
    <section className="now-places" aria-labelledby="now-title">
      <div className="section-head">
        <h2 id="now-title">{t("home.nowTitle")}</h2>
        <a href={href("places")}>{t("common.more")}</a>
      </div>
      <p className="now-sub">{t("home.nowSub")}</p>
      {rows === null ? (
        <p className="muted">{t("common.loading")}</p>
      ) : open.length === 0 ? (
        <p className="muted">{t("home.nowEmpty")}</p>
      ) : (
        <ul className="now-list">
          {open.map((p) => {
            const mine = p.ex.languages.includes(locale);
            const langs = mine ? [locale, ...p.ex.languages.filter((l) => l !== locale)] : p.ex.languages;
            return (
              <li key={p.id}>
                <a href={href("places")} className="now-row">
                  <span className="now-text">
                    <span className="now-name" lang="ko">{p.name}</span>
                    <span className="now-meta">
                      {t(("places.kind." + p.kind) as MessageKey)} · {t("places.km", { km: p.km.toFixed(1) })}
                    </span>
                    <span className="now-tags">
                      <span className="now-open"><Clock size={14} aria-hidden /> {t("places.openUntil", { time: p.until! })}</span>
                      {langs.slice(0, 2).map((l) => (
                        <span key={l} className={"lang-badge" + (l === locale ? " mine" : "")} lang={l}>{nativeName(l)}</span>
                      ))}
                      {p.ex.checked && <span className="now-checked">{t("places.checked")}</span>}
                    </span>
                  </span>
                  <ChevronRight className="flip chev" size={20} aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      <p className="now-example">{t("home.nowExample")}</p>
    </section>
  );
}
