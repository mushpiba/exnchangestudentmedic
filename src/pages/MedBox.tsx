// 먹고 있는 약. 환자가 약 상자·봉투를 사진으로 찍거나 이름으로 찾아 의원에 보낸다(2026-12-01).
// 예전에는 접수대가 '고향 약 성분 보기' 도구를 찾아 열어야 했다. 이제 질문지가 환자에게 직접 안내한다:
// '약을 먹었나요?'·'매일 먹는 약이 있나요?'에 '예'라고 답하면 이 상자가 열린다.
// 사진은 휴대폰에서 줄여(긴 변 1280px부터, JPEG) 한 장 15만 자 안으로 보낸다. 서버는 마지막 3장만 둔다.
// 이름으로 찾기는 학생용 '고향 약 → 한국 약'과 같은 자료(foreign-meds.json)를 쓴다. 성분 대조·대체 약 추천은 하지 않는다.
import { useMemo, useRef, useState } from "react";
import { Camera, Check, Search, Trash2, X } from "lucide-react";
import { useI18n } from "../i18n";
import { findForeign } from "../lib/medMatch";
import type { MedFound } from "../clinic/server";

/** 이 줄에 '예'라고 하면 약 상자를 연다. */
export const MED_LINES = new Set(["staff.q.tookMeds", "staff.q.regularMeds"]);

const MAX_PHOTO = 140000;

/** 사진을 줄여 JPEG data URL로. 글자가 읽힐 만큼은 남기고, 크면 한 단계씩 더 줄인다. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = url;
    });
    for (const [edge, q] of [
      [1280, 0.7],
      [1024, 0.6],
      [800, 0.5],
      [640, 0.45],
    ] as const) {
      const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", q);
      if (data.length <= MAX_PHOTO) return data;
    }
    throw new Error("too big");
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Save = (m: { photos?: string[]; found?: MedFound[]; clear?: boolean }) => Promise<void>;

export function MedBox({ photos, found, save }: { photos: number; found: MedFound[]; save: Save }) {
  const { t, locale } = useI18n();
  const [pending, setPending] = useState("");
  const regions = useMemo(() => new Intl.DisplayNames([locale], {type:"region"}), [locale]);
  const input = useRef<HTMLInputElement>(null);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const results = useMemo(() => findForeign(q).products.slice(0, 6), [q]);
  const selected = results.find((p) => p.key === pending);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await fn();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const addPhoto = (file?: File) =>
    file &&
    run(async () => {
      const data = await shrink(file);
      await save({ photos: [data] });
      setThumbs((prev) => [...prev, data].slice(-3));
    });
  const pick = (key: string, name: string) =>
    run(async () => {
      if (!found.some((f) => f.key === key)) await save({ found: [...found, { key, name }] });
      setQ("");
      setPending("");
    });

  return (
    <section className="med-box">
      <h3>{t("visit.medTitle")}</h3>
      <p>{t("visit.medLead")}</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          addPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button type="button" className="primary" disabled={busy} onClick={() => input.current?.click()}>
        <Camera size={18} aria-hidden /> {t("visit.medPhoto")}
      </button>
      {thumbs.length > 0 && (
        <div className="med-thumbs">
          {thumbs.map((src, i) => (
            <img key={i} src={src} alt="" />
          ))}
        </div>
      )}
      {photos > 0 && (
        <p className="med-sent">
          <Check size={16} aria-hidden /> {t("visit.medPhotos", { n: photos })}
          <button type="button" className="quiet" disabled={busy} onClick={() => run(async () => (await save({ clear: true }), setThumbs([])))}>
            <Trash2 size={16} aria-hidden /> {t("visit.medClear")}
          </button>
        </p>
      )}

      <label className="field med-find">
        <span>
          <Search size={16} aria-hidden /> {t("visit.medFind")}
        </span>
        <input type="search" value={q} onChange={(e) => {setPending(""); setQ(e.target.value);} } placeholder="Цитрамон, Panadol, 感冒灵" dir="auto" />
      </label>
      {results.length > 0 && (
        <ul className="med-results">
          {results.map((p) => (
            <li key={p.key}>
                <button type="button" className="ux-med-choice" disabled={busy} aria-pressed={p.key === pending} onClick={() => setPending(p.key)}>
                  <b dir="auto">{p.name}</b>
                  <small>{p.countries.map((code) => /^[A-Z]{2}$/.test(code) ? regions.of(code) ?? code : code).join(", ")}</small>
                  <small dir="auto">{p.ingredients.map((i) => [i.inn, i.amount].filter(Boolean).join(" ")).join(" · ")}</small>
                </button>
            </li>
          ))}
        </ul>
      )}
      {selected && <div className="confirm">
        <p>{t("visit.medTitle")} · <strong dir="auto">{selected.name}</strong></p>
        <button type="button" className="primary" disabled={busy} onClick={() => pick(selected.key,selected.name)}>{t("visit.medPick")} · {t("community.submit")}</button>
      </div>}
      {q.trim().length >= 2 && !results.length && <p className="muted small">{t("visit.medNone")}</p>}
      {found.length > 0 && (
        <ul className="med-found">
          {found.map((f) => (
            <li key={f.key}>
              <Check size={16} aria-hidden /> <span dir="auto">{f.name}</span>
              <button
                type="button"
                className="quiet"
                disabled={busy}
                aria-label={t("visit.medRemove")}
                onClick={() => run(() => save({ found: found.filter((x) => x.key !== f.key) }))}
              >
                <X size={16} aria-hidden /> {t("visit.medRemove")}
              </button>
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <p className="send-error" role="alert">
          {t("visit.medFailed")}
        </p>
      )}
    </section>
  );
}
