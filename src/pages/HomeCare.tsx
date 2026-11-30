// 귀가·복약 안내와 약국 전달 카드(세 쪽 합본 12번). 의원 화면에서 고른 안내가 주소(#/r/번호/다음 진료일)에 들어 있어,
// 환자가 QR을 찍으면 자기 언어로 읽는다. 약국 카드는 어느 약국에서든 보여 주는 한국어 카드다.
// 특정 약국을 지정·안내·추천하지 않는다(약사법 제24조 담합 금지 — 내지 않기로 한 것).
// 안내 문장은 미리 번역해 둔 고정 문장뿐이다(결정 8). 환자의 정보는 들어 있지 않다.
import { useState } from "react";
import { Check, Globe } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { LOCALES } from "../i18n/locales";
import { DESK_LINES, decodeSheet } from "../content/desk";
import { NaruMark } from "../components/art";

const PHARMACY: MessageKey[] = ["pharmacy.l1", "pharmacy.l2", "pharmacy.l3", "pharmacy.l4"];

export function HomeCare({ code, next }: { code?: string; next?: string }) {
  const { t, tk, locale, rtl, setLocale } = useI18n();
  const [langOpen, setLangOpen] = useState(false);
  const lines = decodeSheet(code).filter((i) => DESK_LINES[i].kind === "tell");
  const date = next && /^\d{4}-\d{2}-\d{2}$/.test(next) ? next : "";
  const mine = { lang: locale, dir: rtl ? "rtl" : "ltr" } as const;
  const korean = locale === "ko-KR";

  return (
    <div className="sheetpage homecare" {...mine}>
      <header className="sheet-top">
        <span className="brand" dir="ltr" aria-label="NARU">
          <NaruMark />
        </span>
        <button type="button" className="lang-button" onClick={() => setLangOpen((v) => !v)}>
          <Globe size={18} aria-hidden />
          <span lang={locale}>{LOCALES.find((l) => l.code === locale)?.native}</span>
        </button>
      </header>
      {langOpen && (
        <div className="langs sheet-langs">
          {LOCALES.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code}
              dir={l.rtl ? "rtl" : "ltr"}
              aria-pressed={l.code === locale}
              onClick={async () => {
                await setLocale(l.code);
                setLangOpen(false);
              }}
            >
              {l.native}
              {l.code === locale && <Check size={16} aria-hidden />}
            </button>
          ))}
        </div>
      )}

      <h1>{t("homecare.title")}</h1>
      <ol className="sheet-lines">
        {lines.map((i) => (
          <li key={i} className="tell">
            <p className="sheet-mine">{t(DESK_LINES[i].k)}</p>
            {!korean && (
              <p className="sheet-ko" lang="ko" dir="ltr">
                {tk(DESK_LINES[i].k)}
              </p>
            )}
          </li>
        ))}
        {date && (
          <li className="tell next-visit">
            <p className="sheet-mine">
              {t("homecare.next")}: <b dir="ltr">{date}</b>
            </p>
            {!korean && (
              <p className="sheet-ko" lang="ko" dir="ltr">
                {tk("homecare.next")}: {date}
              </p>
            )}
          </li>
        )}
      </ol>

      <section className="pharmacy-card" aria-labelledby="pharmacy-title">
        <h2 id="pharmacy-title">{t("pharmacy.title")}</h2>
        <p className="muted">{t("pharmacy.any")}</p>
        <div className="pharmacy-paper" lang="ko" dir="ltr">
          {PHARMACY.map((k) => (
            <p key={k}>
              <strong>{tk(k)}</strong>
              {!korean && (
                <small lang={locale} dir={rtl ? "rtl" : "ltr"}>
                  {t(k)}
                </small>
              )}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
