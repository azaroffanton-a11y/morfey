import { describe, expect, it } from "vitest";
import { narrationText, storyConfirmation, storyRequestSchema } from "./sphere-story";

describe("Sphere story confirmation", () => {
  it("accepts a new lighthouse request after refusing space in the same unpunctuated turn", () => {
    const text =
      "У меня самокат а собаки у нас нет Сегодня не хочу про космос Расскажи пожалуйста сказку про морской маяк";
    expect(storyConfirmation([{ role: "user", text }], text)).toBe(true);
  });
  it("a refusal after a direct request still cancels the story", () => {
    const text = "Расскажи сказку про маяк Нет не хочу потом";
    expect(storyConfirmation([{ role: "user", text }], text)).toBe(false);
  });
  it("a negated or quoted request is not consent", () => {
    for (const text of ["Не расскажи сказку", "Я сказал «расскажи сказку»"])
      expect(storyConfirmation([{ role: "user", text }], text)).toBe(false);
  });
  it("accepts the child's explicit story request", () => {
    expect(
      storyConfirmation(
        [{ role: "user", text: "Расскажи сказку про гараж дедушки." }],
        "Расскажи сказку про гараж дедушки.",
      ),
    ).toBe(true);
    const text = "Привет, Сфера! У дедушки красные ворота. Расскажи сказку про мой мир";
    expect(
      storyConfirmation(
        [
          { role: "user", text },
          { role: "assistant", text: "Сейчас соберу ниточки." },
        ],
        text,
      ),
    ).toBe(true);
  });
  it("accepts yes only after a story offer", () => {
    expect(
      storyConfirmation(
        [
          { role: "assistant", text: "Хочешь послушать сказку?" },
          { role: "user", text: "Да" },
        ],
        "Да",
      ),
    ).toBe(true);
    expect(
      storyConfirmation(
        [
          { role: "assistant", text: "Тебе нравится дача?" },
          { role: "user", text: "Да" },
        ],
        "Да",
      ),
    ).toBe(false);
  });
  it("rejects an obsolete confirmation after a correction", () => {
    expect(
      storyConfirmation(
        [
          { role: "user", text: "Расскажи сказку." },
          { role: "assistant", text: "Сейчас." },
          { role: "user", text: "Не хочу, потом." },
        ],
        "Расскажи сказку.",
      ),
    ).toBe(false);
    expect(
      storyConfirmation([{ role: "user", text: "Давай потом сказку." }], "Давай потом сказку."),
    ).toBe(false);
  });
  it("accepts fragmented input only as the complete latest request", () => {
    const lines = [
      { role: "user" as const, text: "Расскажи " },
      { role: "user" as const, text: "сказку." },
    ];
    expect(storyConfirmation(lines, "Расскажи сказку.")).toBe(true);
    expect(storyConfirmation(lines, "Расскажи ")).toBe(false);
  });
  it("never accepts a client-provided owner", () => {
    expect(
      storyRequestSchema.safeParse({
        requestId: "34fbe781-0905-4db0-a580-bf94e3fbe9f8",
        userId: "another-owner",
      }).success,
    ).toBe(false);
  });
  it("narrates immutable prose without rewriting or scene labels", () => {
    expect(
      narrationText(
        {
          scenes: [{ text: "Петя открыл дверь." }, { text: "За дверью шумел лес." }],
        },
        1,
      ),
    ).toBe("За дверью шумел лес.");
  });
  it("never speaks the story title before the first scene", () => {
    expect(
      narrationText({ scenes: [{ text: "Петя открыл дверь." }, { text: "За дверью шумел лес." }] }, 0),
    ).toBe("Петя открыл дверь.");
  });
});
