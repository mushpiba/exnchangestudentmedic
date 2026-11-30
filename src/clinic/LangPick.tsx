// 언어 고르기. 의원 화면은 한국어라 언어 이름을 한국어로 먼저, 그 언어로 쓴 이름을 옆에 둔다.
import { LOCALES, type Locale } from "../i18n/locales";
import { PATIENT_LOCALES } from "./lang";
import { ChipBox } from "./Steps";

const ko = (code: Locale) => LOCALES.find((l) => l.code === code)!;

/** 여러 개 고르기(직원이 말할 수 있는 언어 등). */
export function LangChips({ value, onChange }: { value: Locale[]; onChange: (next: Locale[]) => void }) {
  return (
    <div className="lang-chips" role="group">
      {PATIENT_LOCALES.map((code) => {
        const on = value.includes(code);
        const l = ko(code);
        return (
          <button
            key={code}
            type="button"
            role="checkbox"
            aria-checked={on}
            className={"lang-chip" + (on ? " on" : "")}
            onClick={() => onChange(on ? value.filter((c) => c !== code) : [...value, code])}
          >
            <ChipBox />
            <span>
              <b>{l.ko}</b>
              <small lang={code} dir={l.rtl ? "rtl" : "ltr"}>
                {l.native}
              </small>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 환자 언어 하나 고르기. 환자가 직접 누를 수 있게 그 언어의 이름을 크게 쓴다. */
export function LangGrid({
  value,
  onChange,
  first = [],
}: {
  value: Locale | null;
  onChange: (code: Locale) => void;
  /** 앞에 둘 언어(의원이 자주 보는 언어). */
  first?: Locale[];
}) {
  const order = [...first.filter((c) => c !== "ko-KR"), ...PATIENT_LOCALES.filter((c) => !first.includes(c))];
  return (
    <div className="lang-grid" role="radiogroup">
      {order.map((code) => {
        const l = ko(code);
        const on = value === code;
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={on}
            className={"lang-cell" + (on ? " on" : "")}
            onClick={() => onChange(code)}
          >
            <strong lang={code} dir={l.rtl ? "rtl" : "ltr"}>
              {l.native}
            </strong>
            <small>{l.ko}</small>
          </button>
        );
      })}
    </div>
  );
}
