import { Info } from "lucide-react";
import { useI18n } from "../i18n";

export function PreviewNotice() {
  const { t } = useI18n();
  return <div className="ux-demo" role="note"><Info size={16} aria-hidden /> {t("ux.demo")}</div>;
}
