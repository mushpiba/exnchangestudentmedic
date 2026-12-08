import { Info } from "lucide-react";
import { useI18n } from "../i18n";

export function PreviewNotice() {
  const { t } = useI18n();
  return <details className="preview-notice"><summary><Info size={15} aria-hidden />{t("places.example")}</summary><p>{t("community.sampleBanner")}</p></details>;
}
