// #/info/bring: 병원 가기 전에 챙길 것(2026-12-02). 가기 전에 챙길 것과 나오기 전에 받을 것을 하나씩 체크한다.
// 신분증이 없어 보험 자격을 확인하지 못하거나, 보험 청구 서류를 받지 않고 나와 다시 가야 하는 일을 줄이려는 것이다.
// 체크는 이 기기에만 둔다 — 무엇을 챙겼는지일 뿐 건강 정보가 아니다.
import { useState } from "react";
import { ChevronDown, ClipboardCheck, ClipboardList, MessageCircleMore, RotateCcw } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { href } from "../app/router";
import { useCard } from "../state/card";
import { PageHead, Section } from "../components/ui";
import { PhraseOverlay } from "../components/PhraseOverlay";

type Item = { id: string; why?: MessageKey };
const BEFORE: Item[] = [{ id: "id", why: "bring.idWhy" }, { id: "insurance", why: "bring.insuranceWhy" }, { id: "meds" }, { id: "card" }, { id: "pay" }];
const AFTER: Item[] = [{ id: "receipt" }, { id: "detail", why: "bring.receiptWhy" }, { id: "rx" }, { id: "cert" }];
const KEY = "naru-bring";

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function Bring({ documentsOnly = false }: { documentsOnly?: boolean }) {
  const { t } = useI18n();
  const { lines } = useCard();
  const [done, setDone] = useState<string[]>(read);
  const [say, setSay] = useState<"bring.askReceipt" | "ux.cert" | null>(null);
  const save = (next: string[]) => {
    setDone(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* private mode: this tab only */
    }
  };
  const toggle = (id: string) => save(done.includes(id) ? done.filter((x) => x !== id) : [...done, id]);
  const list = (items: Item[]) => (
    <ul className="arrival-list bring-list">
      {items.map(({ id, why }) => {
        const title = t(("bring." + id) as MessageKey);
        const checked = done.includes(id);
        const tick = <input type="checkbox" className="bring-item" checked={checked} aria-label={title} onChange={() => toggle(id)} />;
        return <li key={id} className={checked ? "done" : undefined}>
          {why ? <>
            <label className="arrival-tick">{tick}</label>
            <details className="arrival-text">
              <summary><span>{title}</span><ChevronDown size={18} aria-hidden /></summary>
              <p>{t(why)}</p>
            </details>
          </> : (
            <label className="bring-check"><span className="arrival-tick">{tick}</span><span>{title}</span></label>
          )}
          {id === "card" && (
            <a className="button bring-link" href={lines.length ? href("card", "view") : href("card")}>
              <ClipboardList size={18} aria-hidden /> {lines.length ? t("nav.card") : t("home.cardCta")}
            </a>
          )}
        </li>;
      })}
    </ul>
  );
  return (
    <section className="bring">
      {!documentsOnly && <>
        <PageHead title={t("bring.title")} intro={t("bring.intro")} icon={<ClipboardCheck />} />
        <Section title={t("bring.before")}>{list(BEFORE)}</Section>
      </>}
      <Section title={t("bring.after")}>
        {documentsOnly && <p className="muted">{t("insurance.privateTip")}</p>}
        <p className="muted small">{t("ux.received")}</p>
        {list(documentsOnly ? AFTER.filter((item) => item.id !== "rx").map(({ id }) => ({ id })) : AFTER)}
        {(["bring.askReceipt", "ux.cert"] as const).map((key) => (
          <button key={key} type="button" className="say" onClick={() => setSay(key)}>
            <MessageCircleMore size={16} aria-hidden /> {t(key)}
          </button>
        ))}
      </Section>
      {!documentsOnly && done.length > 0 && (
        <button type="button" onClick={() => save([])}>
          <RotateCcw size={18} aria-hidden /> {t("bring.reset")}
        </button>
      )}
      {say && <PhraseOverlay phrase={say} kind="say" onClose={() => setSay(null)} />}
    </section>
  );
}
