import { describe, expect, it } from "vitest";
import { nameStressRule, SPHERE_CONVERSATION } from "./child-voice";
import { voiceContext, voiceStartSchema } from "./child-voice";

describe("private caller memory", () => {
  it("restores only the extracted event, not the lasting interest, as dated callback context", () => {
    const event = "Сегодня я смотрел фильм назад в будущее";
    expect(
      voiceContext([
        {
          id: "call",
          created_at: "2026-11-27T22:20:00Z",
          caller_text: `${event}\nБудущее`,
          context_notes: [{ text: event, evidence: event }],
        },
      ]),
    ).toEqual([
      { date: "2026-11-27T22:20:00Z", statements: event, about: event, source: "caller_report" },
    ]);
  });
  it("does not revive the whole dialogue when extraction found no episodic context", () => {
    expect(
      voiceContext([
        {
          id: "call",
          created_at: "2026-11-27",
          caller_text: "Будущее",
          context_notes: [],
        },
      ]),
    ).toEqual([]);
  });
  it("keeps original real-life statements and later corrections separately from fictional memory", () => {
    const notes = voiceContext([
      { id: "1", created_at: "2026-11-24T16:00:00Z", caller_text: "У дедушки красные ворота." },
      { id: "2", created_at: "2026-11-25T16:00:00Z", caller_text: "Нет, ворота зелёные." },
    ]);
    expect(notes).toEqual([
      {
        date: "2026-11-24T16:00:00Z",
        statements: "У дедушки красные ворота.",
        source: "caller_report",
      },
      { date: "2026-11-25T16:00:00Z", statements: "Нет, ворота зелёные.", source: "caller_report" },
    ]);
  });
  it("never receives an owner or remembered facts from the browser", () => {
    const input = { type: "app.start", token: "a".repeat(30) };
    expect(voiceStartSchema.safeParse(input).success).toBe(true);
    expect(voiceStartSchema.safeParse({ ...input, timeZone: "Europe/Moscow" }).success).toBe(true);
    expect(voiceStartSchema.safeParse({ ...input, timeZone: "invalid" }).success).toBe(false);
    expect(voiceStartSchema.safeParse({ ...input, userId: "another-account" }).success).toBe(false);
    expect(voiceStartSchema.safeParse({ ...input, facts: ["invented"] }).success).toBe(false);
  });
  it("does not invent context from an empty conversation", () => {
    expect(voiceContext([{ id: "1", created_at: "2026-11-24", caller_text: " " }])).toEqual([]);
  });
});

describe("the child's name in the live voice", () => {
  it("asks for the marked spelling only when the stress is certain", () => {
    expect(nameStressRule("Антон")).toContain("Ант+оши");
    expect(nameStressRule("Велимир")).toBe("");
  });
});

describe("Sphere reply length", () => {
  it("offers simple tangible adventure-start actions in two distinct settings", () => {
    expect(SPHERE_CONVERSATION).toContain("— первое направление открывает осязаемое действие приключения по теме этого факта;");
    expect(SPHERE_CONVERSATION).toContain("— второе направление открывает осязаемое действие приключения в контрастной теме из {contrastTheme}.");
    expect(SPHERE_CONVERSATION).toContain("делись реальным достоверным интересным фактом по теме. Открывай");
    expect(SPHERE_CONVERSATION).toContain("— contrastTheme: контрастный мир для второго направления не из сохраненных интересов ребенка.");
    expect(SPHERE_CONVERSATION).toContain("— reality: интересы и увлечения ребёнка. Помогает говорить на одном языке; сказка рождается из сегодняшней искры.");
    expect(SPHERE_CONVERSATION).toContain("Действия короткие и простые — не придумывай за автора, о чём будет сказка.");
    expect(SPHERE_CONVERSATION).not.toContain("Зачины давай широкими, манящими образами");
  });
  it("limits each reply to one or two natural phrases", () => {
    expect(SPHERE_CONVERSATION).toContain("одной-двумя естественными фразами");
    expect(SPHERE_CONVERSATION).not.toContain("двумя-тремя короткими фразами");
  });
});
