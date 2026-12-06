import { Camera, ChevronRight, ClipboardList, Globe } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { useCard } from "../state/card";

/** 약 두 갈래와 증상 카드(2026-12-06). 탭이 아니어서 홈 맨 위와 의료 안내 맨 위, 두 곳에 같은 모양으로 둔다. */
export function ToolRows() {
  const { t } = useI18n();
  const { lines } = useCard();
  return (
    <div className="primary-actions grouped">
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
      <a className="action2" href={lines.length ? href("card", "view") : href("card")}>
        <span className="icon-box">
          <ClipboardList size={20} aria-hidden />
        </span>
        <span className="a2-text">
          <span className="a2-title">{t("home.cardCta")}</span>
          <span className="a2-sub">{lines.length ? t("home.cardResume", { n: lines.length }) : t("home.sub")}</span>
        </span>
        <ChevronRight className="flip chev" size={20} aria-hidden />
      </a>
    </div>
  );
}
