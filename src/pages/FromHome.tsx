// Home medicine → Korean medicine: the student photographs or types what they took at home, sees its
// ingredients in their language, Korean OTC products with the same ingredients, and a Korean sentence to
// show the pharmacist. The pack from home is rarely in Korean, so its photo is read with Latin and Cyrillic.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ClipboardPlus, Globe, Info as InfoIcon, Search, ShieldCheck } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { useCard } from "../state/card";
import { INGREDIENTS, PRODUCTS, ingredientKey, officialItem } from "../content/medicines";
import { FOREIGN, FOREIGN_CHECKED, type ForeignIngredient, type ForeignProduct } from "../content/foreignMeds";
import { findForeign, koreanAlternatives } from "../lib/medMatch";
import { readText, HOME_PACK } from "../lib/ocr";
import { Chip, Notice, Out, PageHead, PhotoRow, Section } from "../components/ui";
import { PhraseOverlay } from "../components/PhraseOverlay";
import { IngredientCard } from "./Medicine";

const COMMON = ["acetaminophen", "ibuprofen", "aspirin", "cetirizine", "loratadine", "loperamide", "smectite", "famotidine", "dextromethorphan", "ambroxol"];

/** The ingredient's Latin name, for staff and for students who know it from the pack. */
const latin = (id: string) => INGREDIENTS[id].names.find((n) => /^[a-z]/.test(n)) ?? id;

function KoreanProducts({ ids }: { ids: string[] }) {
  const { t } = useI18n();
  return (
    <>
      {ids.map((p) => (
        <div className="product" key={p}>
          <strong lang="ko">{PRODUCTS[p].ko}</strong>
          <small>
            {t("med.mainIngredients")}: <span lang="ko">{PRODUCTS[p].mainKo}</span>
          </small>
          <Out href={officialItem(PRODUCTS[p].itemSeq)}>{t("med.official")}</Out>
        </div>
      ))}
    </>
  );
}

export function FromHome() {
  const { t, tk } = useI18n();
  const { card, addMed, removeMed } = useCard();
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<ForeignProduct | null>(null);
  const [chip, setChip] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [added, setAdded] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [read, setRead] = useState("");
  const [failed, setFailed] = useState(false);
  const run = useRef(0);

  useEffect(() => {
    if (!photo) return setPreview("");
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const found = useMemo(() => findForeign(query), [query]);
  // Even a single match can be a different formulation. Only the user can identify the pack.
  const product = picked;
  const byIngredient = found.ingredients.length > 0 || found.inns.length > 0;
  const ingredients: ForeignIngredient[] = chip
    ? [{ id: chip, inn: latin(chip) }]
    : product
      ? product.ingredients
      : found.products.length && !byIngredient
        ? []
        : [...found.ingredients.map((id) => ({ id, inn: latin(id) })), ...found.inns.map((inn) => ({ inn }))];
  const known = ingredients.flatMap((i) => (i.id && INGREDIENTS[i.id] ? [i.id] : []));
  const alt = useMemo(() => koreanAlternatives(known, known.length === ingredients.length), [known.join(), ingredients.length]);

  const reset = (value = "") => {
    setQuery(value);
    setPicked(null);
    setChip(null);
    setAdded(false);
  };

  /** A photo of the pack, read on this device, becomes the search text — which stays editable. */
  async function readPhoto(file: File) {
    const id = ++run.current;
    setPhoto(file);
    setRead("");
    setProgress(0);
    setFailed(false);
    reset();
    try {
      const text = await readText(file, (p) => id === run.current && setProgress(p), HOME_PACK);
      if (id !== run.current) return;
      setRead(text);
      setFailed(!text);
      if (text) reset(text);
    } catch {
      if (id === run.current) setFailed(true);
    } finally {
      if (id === run.current) setProgress(null);
    }
  }
  const medId = "home:" + (product?.key ?? known.join("+"));
  const exists = card.takeItems.some((m) => m.id === medId);
  const partial = !alt.same.length && (ingredients.length > 1 || alt.each.some((a) => a.kind === "combo"));
  const names = (inKorean: boolean) => ingredients.map((i) => {
    const local = i.id && INGREDIENTS[i.id] ? (inKorean ? tk : t)(ingredientKey(i.id)) : i.inn;
    return [local, local.toLowerCase() === i.inn.toLowerCase() ? "" : "(" + i.inn + ")", i.amount].filter(Boolean).join(" ");
  }).join(", ");

  return (
    <section className="medicine from-home">
      <PageHead title={t("meds.fromHome")} intro={t("hm.intro")} icon={<Globe />} />
      <p className="muted small">{t("hm.data", { n: FOREIGN.length, date: FOREIGN_CHECKED })}</p>

      <PhotoRow onPick={readPhoto} busy={progress !== null} />
      <p className="muted small">
        <ShieldCheck size={14} aria-hidden /> {t("med.firstLoad")}
      </p>

      <label className="search">
        <Search size={18} aria-hidden />
        <input
          ref={search}
          type="search"
          name="home-medicine"
          autoComplete="off"
          dir="auto"
          value={query}
          placeholder={t("hm.example")}
          aria-label={t("hm.searchLabel")}
          onChange={(e) => { ++run.current; setProgress(null); setPhoto(null); setRead(""); setFailed(false); reset(e.target.value); }}
        />
      </label>

      {preview && <img className="package" src={preview} alt="" />}
      {progress !== null && (
        <div className="progress-box" role="status">
          <progress max={100} value={progress} />
          <span>{t("med.analyzing", { p: progress })}</span>
        </div>
      )}
      {failed && <Notice>{t("med.noText")}</Notice>}
      {read && (
        <details className="recognized">
          <summary>{t("med.recognized")}</summary>
          <p className="muted">{t("med.recognizedHint")}</p>
          <textarea dir="auto" value={read} onChange={(e) => { setRead(e.target.value); reset(); }} />
          <button type="button" onClick={() => reset(read)}>
            {t("med.reanalyze")}
          </button>
        </details>
      )}

      {!query.trim() && (
        <Section title={t("hm.common")}>
          <div className="choices ingredient-choices">
            {COMMON.filter((id) => INGREDIENTS[id]).map((id) => (
              <Chip key={id} on={chip === id} onClick={() => { reset(); setChip(chip === id ? null : id); }}>
                {t(ingredientKey(id))}
              </Chip>
            ))}
          </div>
        </Section>
      )}

      {!picked && !chip && !byIngredient && found.products.length > 0 && (
        <Section title={t("hm.pick")}>
          <ul className="rows">
            {found.products.map((p) => (
              <li key={p.key}>
                <button type="button" className="item" onClick={() => setPicked(p)}>
                  <span className="item-text">
                    <span className="item-title" lang="en" dir="ltr">{p.name}</span>
                    <span className="item-sub" dir="ltr">{p.ingredients.map((i) => i.inn + (i.amount ? " " + i.amount : "")).join(" · ")}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {query.trim().length >= 2 && !product && !chip && !found.products.length && !ingredients.length && <Notice>{t("hm.notFound")}</Notice>}

      {ingredients.length > 0 && (
        <div className="med-result" aria-live="polite">
          {partial && <Notice>{t("ux.partial")} · {ingredients.filter((i) => !i.id || !INGREDIENTS[i.id] || alt.each.some((a) => a.id === i.id && a.kind === "none")).map((i) => i.inn).join(", ") || names(false)}</Notice>}
          <Section title={product ? t("hm.ingredientsOf", { name: product.name }) : undefined}>
            {product && (
              <p className="flag">
                <InfoIcon size={18} aria-hidden />
                <span>
                  {t("hm.countryNote")} <Out href={product.source}>{t("common.source")}</Out>
                </span>
              </p>
            )}
            {ingredients.map((i) =>
              i.id && INGREDIENTS[i.id] ? (
                <IngredientCard key={i.inn} id={i.id} amount={i.amount} />
              ) : (
                <article className="ingredient" key={i.inn}>
                  <header>
                    <h3 lang="en" dir="ltr">
                      {i.inn}
                      {i.amount && <span className="amount"> · {i.amount}</span>}
                    </h3>
                  </header>
                  <p className="muted">{t("hm.unknown")}</p>
                </article>
              ),
            )}
          </Section>

          {alt.same.length > 0 && (
            <Section title={t("hm.same")}>
              <KoreanProducts ids={alt.same} />
            </Section>
          )}
          {alt.each.map(({ id, kind, products }) => {
            const ingredient = t(ingredientKey(id));
            const title =
              kind === "combo" ? t("hm.combos", { name: ingredient }) : ingredients.length > 1 ? t("hm.single", { name: ingredient }) : t("hm.same");
            return (
              <Section key={id} title={title}>
                {kind === "none" ? <Notice>{t("hm.none")}</Notice> : <KoreanProducts ids={products.slice(0, 6)} />}
              </Section>
            );
          })}
          {(alt.same.length > 0 || alt.each.some((a) => a.kind !== "none")) && (
            <p className="muted">
              <InfoIcon size={14} aria-hidden /> {t("hm.doseNote")}
            </p>
          )}
          {ingredients.some((i) => !i.id || !INGREDIENTS[i.id]) && known.length === 0 && <Notice>{t("hm.none")}</Notice>}

          <div className="actions column">
            <button type="button" className="primary" onClick={() => setAsking(true)}>
              {t("hm.ask")}
            </button>
            {known.length > 0 && known.length === ingredients.length && (
              <button
                type="button"
                disabled={exists}
                onClick={() => {
                  addMed({ id: medId, name: product?.name ?? known.map((i) => tk(ingredientKey(i))).join(" + "), ingredients: known });
                  setAdded(true);
                }}
              >
                {exists ? <Check aria-hidden /> : <ClipboardPlus aria-hidden />}
                {exists ? t("med.added") : t("med.addToCard")}
              </button>
            )}
            {exists && <a className="button" href={href("card", "view")}>{t("nav.card")}</a>}
            {added && exists && <button type="button" onClick={() => { removeMed(medId); setAdded(false); }}>{t("ux.undo")}</button>}
            <button type="button" onClick={() => {
              ++run.current; reset(); setPhoto(null); setRead(""); setProgress(null); setFailed(false);
              search.current?.focus(); search.current?.scrollIntoView({ block: "center" });
            }}>
              {t("hm.again")}
            </button>
          </div>
        </div>
      )}

      <p className="disclaimer">{t("disclaimer.otc")}</p>
      {asking && (
        <PhraseOverlay
          phrase="hm.askLine"
          kind="say"
          details={product ? [product.name] : []}
          params={{ mine: { names: names(false) }, ko: { names: names(true) } }}
          onClose={() => setAsking(false)}
        />
      )}
    </section>
  );
}
