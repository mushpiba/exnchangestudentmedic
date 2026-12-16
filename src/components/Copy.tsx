import { useState } from "react";
import { Copy } from "lucide-react";
import { useI18n } from "../i18n";

export function CopyText({ value }: { value: string }) {
  const { t } = useI18n();
  const [result, setResult] = useState("");
  return <>
    <button type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setResult(value);
      } catch { setResult("manual"); }
    }}><Copy size={16} aria-hidden /> {t("ux.copy")}</button>
    <span role="status">{result === value && t("common.done")}</span>
    {result === "manual" && <input aria-label={t("ux.copy")} readOnly value={value} onFocus={(e) => e.target.select()} />}
  </>;
}

export function AskAgain({ value }: { value: string }) {
  const { t, tk } = useI18n();
  return <div className="ux-repeat">
    <CopyText value={value} />
    <details><summary>{t("visit.again")}</summary><strong lang="ko" dir="ltr">{tk("ans.again")}</strong></details>
  </div>;
}
