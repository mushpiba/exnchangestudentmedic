import { BookOpen, ChevronRight, GraduationCap, ShieldCheck, Siren } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { useSchoolInfo } from "../state/prefs";
import { NowPlaces } from "../components/NowPlaces";
import { ToolRows } from "../components/ToolRows";
import { HomeHead } from "../components/HomeHead";
import { ContinueCard } from "../components/ContinueCard";

export function Home() {
  const { t } = useI18n();
  const school = useSchoolInfo();
  return (
    <div className="home">
      <HomeHead />
      <ContinueCard activeOnly />
      <ToolRows />
      <NowPlaces />
      <nav className="hub-links home-links" aria-label={t("home.tools")}>
        {school && <a href={href("school")}><GraduationCap size={22} aria-hidden /><span>{t(school.name)}</span><ChevronRight className="flip" size={20} aria-hidden /></a>}
        <a href={href("info", "first-visit")}><BookOpen size={22} aria-hidden /><span>{t("campus.firstVisit")}</span><ChevronRight className="flip" size={20} aria-hidden /></a>
        <a href={href("info", "arrival")}><ShieldCheck size={22} aria-hidden /><span>{t("cont.arrivalTitle")}</span><ChevronRight className="flip" size={20} aria-hidden /></a>
        <a href={href("info", "flags")}><Siren size={22} aria-hidden /><span>{t("home.emergencyTitle")}</span><ChevronRight className="flip" size={20} aria-hidden /></a>
      </nav>
    </div>
  );
}
