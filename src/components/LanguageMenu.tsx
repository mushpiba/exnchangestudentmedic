import { useState } from "react";
import { Check, ChevronRight, Globe, Settings2 } from "lucide-react";
import { href } from "../app/router";
import { useI18n } from "../i18n";
import { LOCALES, nativeName } from "../i18n/locales";
import { BottomSheet } from "./BottomSheet";

export function SetupLink({ onClick }: { onClick?: () => void }) {
  const { t } = useI18n();
  return (
    <a href={href("welcome")} onClick={onClick}>
      <Settings2 size={22} aria-hidden />
      <span>{t("welcome.setup")}</span>
      <ChevronRight className="flip" size={20} aria-hidden />
    </a>
  );
}

export function LanguageMenu({ showSetup = false }: { showSetup?: boolean }) {
  const { t, locale, setLocale } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="lang-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <Globe size={18} aria-hidden />
        <span lang={locale}>{nativeName(locale)}</span>
      </button>
      {open && (
        <BottomSheet title={t("lang.title")} onClose={() => setOpen(false)}>
          {(close) => (
            <>
              {showSetup && <nav className="hub-links"><SetupLink onClick={() => setOpen(false)} /></nav>}
              <div className="langs">
                {LOCALES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    lang={l.code}
                    dir={l.rtl ? "rtl" : "ltr"}
                    aria-pressed={l.code === locale}
                    onClick={async () => {
                      await setLocale(l.code);
                      close();
                    }}
                  >
                    {l.native}
                    {l.code === locale && <Check size={16} aria-hidden />}
                  </button>
                ))}
              </div>
            </>
          )}
        </BottomSheet>
      )}
    </>
  );
}
