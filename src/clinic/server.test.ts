// 검토 모드 서버가 실서버(supabase/clinic.sql)와 같은 규칙을 지키는지.
import { beforeEach, describe, expect, it } from "vitest";
import { CONSENT_VERSION, createPreview, seoulDay } from "./server";

const memory = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  },
});

const consent = { version: CONSENT_VERSION, personal: true as const, sensitive: true as const };

describe("preview server", () => {
  beforeEach(() => memory.clear());

  it("makes a clinic only after the clinic agrees to the handling terms", async () => {
    const s = createPreview();
    await expect(s.saveClinic({ name: "의원", nameEn: "", profile: {}, sheet: { picked: [0], own: [] }, agree: false })).rejects.toThrow();
    const code = await s.saveClinic({ name: "의원", nameEn: "", profile: {}, sheet: { picked: [0], own: [] }, agree: true });
    expect((await s.clinicSheet(code))?.accepts).toBe(true);
  });

  it("keeps a language request pending across sessions and ignores duplicate submissions", async () => {
    const s = createPreview();
    await expect(s.requestLanguage("uz")).rejects.toThrow();
    await s.saveClinic({ name: "Test", nameEn: "", profile: {}, sheet: null, agree: true });
    await s.requestLanguage("uz");
    await s.requestLanguage("uz");
    expect(await createPreview().languageRequests()).toEqual([{ locale: "uz", status: "pending" }]);
    expect(await s.mapLanguages()).toEqual([]);
  });

  it("refuses a patient's answers without both consents, then lists them for the clinic", async () => {
    const s = createPreview();
    const code = await s.saveClinic({ name: "의원", nameEn: "", profile: {}, sheet: { picked: [0, 1], own: [] }, agree: true });
    await expect(s.submit({ code, locale: "ru-RU", name: "A", answers: {}, consent: { ...consent, sensitive: false as unknown as true } })).rejects.toThrow();
    const v = await s.submit({ code, locale: "ru-RU", name: "IVANOV", answers: { n0: "yes" }, consent });
    const list = await s.visits(seoulDay());
    expect(list.map((x) => x.name)).toEqual(["IVANOV"]);
    expect(await s.days(seoulDay(), seoulDay())).toEqual([{ d: seoulDay(), n: 1 }]);
    await expect(s.inbox(v.id, "wrong token")).rejects.toThrow();
    expect((await s.inbox(v.id, v.token)).answers).toEqual({ n0: "yes" });
  });

  it("delivers what the clinic sends, takes one signature, and forgets on request", async () => {
    const s = createPreview();
    const code = await s.saveClinic({ name: "의원", nameEn: "", profile: {}, sheet: { picked: [0], own: [] }, agree: true });
    const v = await s.submit({ code, locale: "uz", name: "B", answers: {}, consent });
    await s.send(v.id, "call", { to: "desk" });
    const doc = await s.send(v.id, "consent", { items: [{ ko: "독감 예방접종", won: 40000 }] });
    expect((await s.visit(v.id)).calledAt).toBeTruthy();
    const inbox = await s.inbox(v.id, v.token);
    expect(inbox.messages.map((m) => m.kind)).toEqual(["call", "consent"]);
    expect((await s.visit(v.id)).messages.every((m) => m.seenAt)).toBe(true);
    await s.answer(v.id, v.token, doc, { agreed: true, sign: "data:image/png;base64,AA" });
    await expect(s.answer(v.id, v.token, doc, { agreed: false })).rejects.toThrow();
    await s.forget(v.id, v.token);
    expect(await s.visits(seoulDay())).toEqual([]);
  });

  it("registers first, takes the basic answers afterwards, and keeps only the last three medicine photos", async () => {
    const s = createPreview();
    // 질문지를 아직 만들지 않은 의원도 등록받는다.
    const code = await s.saveClinic({ name: "의원", nameEn: "", profile: {}, sheet: null, agree: true });
    expect((await s.clinicSheet(code))?.sheet).toEqual({ picked: [], own: [] });
    await s.saveClinic({ name: "의원", nameEn: "", profile: {}, sheet: { picked: [0, 1], own: [] }, agree: false });
    const v = await s.submit({ code, locale: "kk", name: "C", answers: {}, consent });
    expect((await s.visits(seoulDay()))[0].answeredAt).toBeNull();
    await s.answerSheet(v.id, v.token, { n0: "no" });
    expect((await s.visit(v.id)).answeredAt).toBeTruthy();
    expect((await s.inbox(v.id, v.token)).answers).toEqual({ n0: "no" });

    const jpeg = (n: number) => "data:image/jpeg;base64," + String(n);
    await expect(s.saveMeds(v.id, v.token, { photos: ["data:image/png;base64,AA"] })).rejects.toThrow();
    for (const n of [1, 2, 3, 4]) await s.saveMeds(v.id, v.token, { photos: [jpeg(n)] });
    await s.saveMeds(v.id, v.token, { found: [{ key: "citramon-ru", name: "Цитрамон" }] });
    expect((await s.meds(v.id)).photos).toEqual([jpeg(2), jpeg(3), jpeg(4)]);
    const d = await s.visit(v.id);
    expect([d.medPhotos, d.medFound.length, !!d.medsAt]).toEqual([3, 1, true]);
    await s.saveMeds(v.id, v.token, { clear: true });
    expect((await s.inbox(v.id, v.token)).medPhotos).toBe(0);
  });
});
