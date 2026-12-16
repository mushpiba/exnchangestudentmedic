import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ClipboardPlus, Info as InfoIcon, Languages, Pill, Search, ShieldCheck } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { useCard } from "../state/card";
import { INGREDIENTS, PRODUCTS, cautionKey, classKey, ingredientKey, officialItem, officialSearch, useKey } from "../content/medicines";
import { analyze, overlap, type Found } from "../lib/medMatch";
import { readText } from "../lib/ocr";
import { Notice, Out, PageHead, PhotoRow } from "../components/ui";
import { PhraseOverlay } from "../components/PhraseOverlay";
import { MedsHomeArt, MedsKoreaArt } from "../components/art";

export function IngredientCard({ id, amount }: { id: string; amount?: string }) {
  const { t, tk, locale } = useI18n();
  const ing = INGREDIENTS[id];
  const mine = t(ingredientKey(id));
  const ko = tk(ingredientKey(id));
  return (
    <article className="ingredient">
      <header>
        <h3>
          {mine}
          {amount && <span className="amount"> · {amount}</span>}
        </h3>
        {locale !== "ko-KR" && mine !== ko && (
          <span lang="ko" className="ko-name">
            {ko}
          </span>
        )}
        <span className="badge">{t(classKey(ing.cls))}</span>
      </header>
      <p className="label">{t("med.uses")}</p>
      <ul className="tags">
        {ing.uses.map((u) => (
          <li key={u}>{t(useKey(u))}</li>
        ))}
      </ul>
      {ing.cautions.length > 0 && (
        <>
          <p className="label">{t("med.cautions")}</p>
          <ul className="cautions">
            {ing.cautions.map((c) => (
              <li key={c}>
                <AlertTriangle size={16} aria-hidden />
                {t(cautionKey(c))}
              </li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}

/** The medicines tab: two ways in, by where the medicine comes from. */
export function MedsMenu() {
  const { t } = useI18n();
  return (
    <section className="medicine">
      <PageHead title={t("med.title")} intro={t("meds.menuIntro")} icon={<Pill />} />
      <div className="meds-menu">
        <a className="meds-big" href={href("meds", "home")}>
          <MedsHomeArt />
          <span className="mb-title">{t("meds.fromHome")}</span>
          <span className="mb-sub">{t("meds.fromHomeSub")}</span>
        </a>
        <a className="meds-big" href={href("meds", "korea")}>
          <MedsKoreaArt />
          <span className="mb-title">{t("ux.korea")}</span>
          <span className="mb-sub">{t("home.medsSub")}</span>
        </a>
      </div>
      <p className="disclaimer">{t("disclaimer.otc")}</p>
    </section>
  );
}

export function Medicine() {
  const { t, tk } = useI18n();
  const { card, addMed, removeMed } = useCard();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Found | null>(null);
  const [failed, setFailed] = useState(false);
  const [added, setAdded] = useState(false);
  const [asking, setAsking] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [includeOverlap, setIncludeOverlap] = useState(false);
  const clearChoice = () => { setConfirmed(false); setIncludeOverlap(false); setAdded(false); };
  const run = useRef(0);

  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function read(picked: File) {
    const id = ++run.current;
    setFile(picked);
    setQuery("");
    setText("");
    setProgress(0);
    setResult(null);
    setFailed(false);
    clearChoice();
    try {
      const recognized = await readText(picked, (p) => id === run.current && setProgress(p));
      if (id !== run.current) return;
      setText(recognized);
      setFailed(!recognized);
      setResult(recognized ? analyze(recognized) : null);
    } catch {
      if (id === run.current) setFailed(true);
    } finally {
      if (id === run.current) setProgress(null);
    }
  }

  function search(value: string) {
    ++run.current;
    setProgress(null);
    setQuery(value);
    setFile(null);
    setText("");
    setFailed(false);
    clearChoice();
    setResult(value.trim().length >= 2 ? analyze(value) : null);
  }

  const ingredientIds = result?.ingredients.map((i) => i.id) ?? [];
  const medId = (result?.products[0] ?? ingredientIds.join("+")) + ":" + ingredientIds.join("+");
  const exists = card.takeItems.some((m) => m.id === medId);
  const duplicates = useMemo(
    () => overlap(ingredientIds, card.takeItems.flatMap((m) => m.ingredients)),
    [ingredientIds.join(), card.takeItems],
  );
  const productNames = result?.products.map((p) => PRODUCTS[p].ko) ?? [];
  const lookupName = productNames[0] ?? (ingredientIds[0] ? tk(ingredientKey(ingredientIds[0])) : query || text.split("\n")[0]);

  return (
    <section className="medicine">
      <PageHead title={t("ux.korea")} intro={t("med.intro")} icon={<Languages />} />
      <PhotoRow onPick={read} busy={progress !== null} />
      <small>{t("med.knownCount", { n: Object.keys(INGREDIENTS).length, m: Object.keys(PRODUCTS).length })}</small>
      <p className="muted small">
        <ShieldCheck size={14} aria-hidden /> {t("med.firstLoad")}
      </p>

      <label className="search">
        <Search size={18} aria-hidden />
        <input
          type="search"
          dir="auto"
          value={query}
          placeholder={t("med.example")}
          aria-label={t("med.or")}
          onChange={(e) => search(e.target.value)}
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

      {result && (
        <div className="med-result" aria-live="polite">
          <small>{t("app.notice")}</small>
          {result.rx && <p className="flag rx">{t("med.rxSeen")}</p>}
          {result.otc && <p className="flag otc">{t("med.otcSeen")}</p>}
          {result.bag && <p className="flag">{t("med.bagSeen")}</p>}
          {duplicates.length > 0 && (
            <p className="flag danger" role="alert">
              <AlertTriangle size={18} aria-hidden />
              {t("med.duplicate", { names: duplicates.map((d) => t(ingredientKey(d))).join(", ") })}
            </p>
          )}

          {result.products.length > 0 && (
            <section className="section">
              <h2>{t("med.products")}</h2>
              {result.products.map((p) => (
                <div className="product" key={p}>
                  <strong lang="ko">{PRODUCTS[p].ko}</strong>
                  <small>
                    {t("med.mainIngredients")}: <span lang="ko">{PRODUCTS[p].mainKo}</span>
                  </small>
                  <Out href={officialItem(PRODUCTS[p].itemSeq)}>{t("med.official")}</Out>
                </div>
              ))}
              {result.products.length === 1 && <label className="check"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />{t("visit.medPick")} · {productNames[0]}</label>}
            </section>
          )}

          {result.families.map((family) => {
            const options = Object.values(PRODUCTS).filter((p) => p.family === family);
            return (
              <div className="flag" key={family}>
                <div>
                  <p>{t("med.family", { brand: family })}</p>
                  <div className="row">
                    {options.map((p) => (
                      <button key={p.ko} type="button" lang="ko" onClick={() => search(p.ko)}>
                        {p.ko}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}

          {result.ingredients.length > 0 ? (
            <section className="section">
              <h2>{t("med.ingredients")}</h2>
              {result.ingredients.map((i) => (
                <IngredientCard key={i.id} id={i.id} amount={i.amount} />
              ))}
              <p className="muted">
                <InfoIcon size={14} aria-hidden /> {t("med.dosage")}
              </p>
            </section>
          ) : (
            result.families.length === 0 && (
              <Notice>
                {t("med.notFound")} {t("med.notFoundHint")}
              </Notice>
            )
          )}

          <div className="actions column">
            {result.ingredients.length > 0 && (
              <button
                type="button"
                className="primary"
                disabled={exists || result.products.length > 1 || (result.products.length === 1 && !confirmed)}
                onClick={() => {
                  addMed({
                    id: medId,
                    name: productNames[0] ?? ingredientIds.map((i) => tk(ingredientKey(i))).join(" + "),
                    ingredients: ingredientIds,
                  });
                  setAdded(true);
                }}
              >
                {added ? <Check aria-hidden /> : <ClipboardPlus aria-hidden />}
                {exists ? t("med.added") : t("med.addToCard")}
              </button>
            )}
            {exists && <a className="button" href={href("card", "view")}>{t("nav.card")}</a>}
            {added && exists && <button type="button" onClick={() => { removeMed(medId); setAdded(false); }}>{t("ux.undo")}</button>}
            {duplicates.length > 0 && <label className="check"><input type="checkbox" checked={includeOverlap} onChange={(e) => setIncludeOverlap(e.target.checked)} />{t("ux.overlap")}</label>}
            <button type="button" onClick={() => setAsking(true)}>
              {t("med.askPharmacist")}
            </button>
            {lookupName && <Out href={officialSearch(lookupName)}>{t("med.official")}</Out>}
          </div>

          {file && (
            <details className="recognized">
              <summary>{t("med.recognized")}</summary>
              <p className="muted">{t("med.recognizedHint")}</p>
              <textarea dir="auto" value={text} onChange={(e) => { setText(e.target.value); setResult(analyze(e.target.value)); clearChoice(); }} />
              <button type="button" onClick={() => setResult(analyze(text))}>
                {t("med.reanalyze")}
              </button>
            </details>
          )}
        </div>
      )}

      <p className="disclaimer">{t("disclaimer.otc")}</p>
      {asking && <PhraseOverlay phrase="med.askPharmacistLine" kind="say" details={[
        ...(confirmed ? productNames : []),
        ...(!includeOverlap ? [] : [
          ...card.takeItems.filter((m) => m.ingredients.some((id) => duplicates.includes(id))).map((m) => "복용 중인 약 · " + m.name),
          "겹치는 성분을 확인해 주세요. " + duplicates.map((id) => tk(ingredientKey(id))).join(", "),
        ]),
      ]} onClose={() => setAsking(false)} />}
    </section>
  );
}
