import { Camera, ChevronRight, ClipboardList, Globe, MapPin } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { useCard } from "../state/card";

/** Home care tasks: symptom card, nearby care and the two medicine tools. */
export function ToolRows() {
  const { t } = useI18n();
  const { lines } = useCard();
  return (
    <div className="care-tools">
      <a className="care-primary" href={lines.length ? href("card", "view") : href("card")}>
        <span className="care-primary-icon"><ClipboardList size={28} aria-hidden /></span>
        <span className="a2-text">
          <span className="a2-title">{t("home.cardCta")}</span>
          <span className="a2-sub">{lines.length ? t("home.cardResume", { n: lines.length }) : t("home.sub")}</span>
        </span>
        <ChevronRight className="flip" size={20} aria-hidden />
      </a>
      <a className="care-find" href={href("places")}>
        <span className="icon-box"><MapPin size={20} aria-hidden /></span>
        <strong>{t("places.title")}</strong>
        <ChevronRight className="flip chev" size={20} aria-hidden />
      </a>
      <div className="medicine-tools">
      <a className="action2" href={href("meds", "home")}>
        <span className="icon-box">
          <Globe size={20} aria-hidden />
        </span>
        <span className="a2-text">
          <span className="a2-title">{t("meds.fromHome")}</span>
          <span className="a2-sub">{t("meds.fromHomeSub")}</span>
        </span>
        <ChevronRight className="flip chev" size={20} aria-hidden />
      </a>
      <a className="action2" href={href("meds", "korea")}>
        <span className="icon-box">
          <Camera size={20} aria-hidden />
        </span>
        <span className="a2-text">
          <span className="a2-title">{t("meds.fromKorea")}</span>
          <span className="a2-sub">{t("home.medsSub")}</span>
        </span>
        <ChevronRight className="flip chev" size={20} aria-hidden />
      </a>
      </div>
    </div>
  );
}
