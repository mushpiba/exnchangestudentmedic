import { useEffect, useState } from "react";
import { placeMetadata, type ReviewedLanguages } from "../content/place-languages";
import { useAccount } from "./account";
import { getServer } from "./server";

export function useReviewedLanguages() {
  const [reviewed, setReviewed] = useState<ReviewedLanguages>({});
  useEffect(() => {
    let active = true;
    getServer().then((s) => s.mapLanguages()).then((rows) => {
      if (active) setReviewed(Object.fromEntries(rows.map((r) => [r.place, r.languages])));
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  return reviewed;
}

export function useClinicLanguages() {
  const { clinic } = useAccount();
  const reviewed = useReviewedLanguages();
  return placeMetadata(clinic?.mapPlace ?? "", false, reviewed).languages;
}
