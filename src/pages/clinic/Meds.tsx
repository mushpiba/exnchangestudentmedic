// 환자가 이름으로 찾아 보낸 고향 약의 성분을 한국어로(세 쪽 합본 14번).
// 예전에는 접수대가 따로 여는 '고향 약 성분 보기' 도구였다. 2026-12-01부터 환자가 질문지 안에서 약 사진을 찍거나
// 이름으로 찾아 보내고(src/pages/MedBox.tsx), 의원은 환자 한 명 화면에서 이 표로 본다.
// 성분과 함량만 보여 준다. '대체 처방 추천'이나 '병용 금기 판정'은 진단에 해당하므로 하지 않는다.
import { KO } from "../../i18n";
import { FOREIGN } from "../../content/foreignMeds";
import { INGREDIENTS, classKey, ingredientKey } from "../../content/medicines";
import type { MedFound } from "../../clinic/server";

export function MedFoundList({ found }: { found: MedFound[] }) {
  if (!found.length) return null;
  return (
    <>
      {found.map((f) => {
        const p = FOREIGN.find((x) => x.key === f.key);
        return (
          <section className="med-card" key={f.key}>
            <h3 dir="auto">{p?.name ?? f.name}</h3>
            {p ? (
              <>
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
              </>
            ) : (
              <p className="muted small">NARU 자료에서 이 약을 더 찾지 못했습니다. 환자에게 약 상자를 보여 달라고 하세요.</p>
            )}
          </section>
        );
      })}
      <p className="muted small">외국 약 자료는 공식 등록 정보 기준이며 약사 검수 전입니다.</p>
    </>
  );
}
