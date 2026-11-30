// 고향 약 성분을 진료실 화면으로(세 쪽 합본 14번). 학생용 ‘고향 약 → 한국 약’의 성분 대조를 의사 화면에 연결한다.
// 성분과 함량만 한국어로 보여 준다. ‘대체 처방 추천’이나 ‘병용 금기 판정’은 진단에 해당하므로 하지 않는다.
// 그래서 학생 화면과 달리 같은 성분의 한국 제품도 보여 주지 않는다.
import { useMemo, useState } from "react";
import { KO } from "../../i18n";
import { findForeign } from "../../lib/medMatch";
import { INGREDIENTS, classKey, ingredientKey } from "../../content/medicines";

export function ClinicMeds() {
  const [q, setQ] = useState("");
  const found = useMemo(() => findForeign(q), [q]);
  const empty = q.trim().length >= 2 && !found.products.length && !found.ingredients.length && !found.inns.length;

  return (
    <div className="clinic">
      <h1>고향 약 성분 보기</h1>
      <p className="muted">
        환자가 보여 주는 약 이름(라틴·키릴·한자 그대로)이나 성분을 적으세요. 우즈베키스탄·카자흐스탄·러시아·중국·베트남
        등에서 흔한 약을 찾습니다.
      </p>
      <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: Цитрамон, Panadol, 感冒灵" />

      {found.products.map((p) => (
        <section className="med-card" key={p.key}>
          <h2>{p.name}</h2>
          <p className="muted small">{p.countries.join(", ")}</p>
          <table className="med-table">
            <tbody>
              {p.ingredients.map((i) => (
                <tr key={i.inn}>
                  <th>{i.id && INGREDIENTS[i.id] ? KO[ingredientKey(i.id)] : "—"}</th>
                  <td lang="en">{i.inn}</td>
                  <td>{i.amount ?? ""}</td>
                  <td>{i.id && INGREDIENTS[i.id] ? KO[classKey(INGREDIENTS[i.id].cls)] : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {p.note && <p className="muted small">{p.note}</p>}
        </section>
      ))}

      {!found.products.length && (found.ingredients.length > 0 || found.inns.length > 0) && (
        <section className="med-card">
          <h2>성분</h2>
          <ul>
            {found.ingredients.map((id) => (
              <li key={id}>
                {KO[ingredientKey(id)]} · {KO[classKey(INGREDIENTS[id].cls)]}
              </li>
            ))}
            {found.inns.map((inn) => (
              <li key={inn} lang="en">
                {inn}
              </li>
            ))}
          </ul>
        </section>
      )}

      {empty && <p className="muted">찾지 못했습니다. 약 상자의 성분명(라틴 문자)을 적어 보세요.</p>}

      <p className="muted small">
        외국 약 79종(공식 등록 정보 기준), 성분 사전 61종. 약사 검수 전 자료입니다. 대체 처방이나 병용 금기는 판정하지
        않습니다.
      </p>
    </div>
  );
}
