import { describe, expect, it } from "vitest";
import { calendarDate, calendarDaysAgo, conversationTimeZone, eventCalendar } from "./conversation-calendar";

describe("event dates in the caller calendar", () => {
  const source = "2026-12-06T18:00:00Z";
  const now = Date.parse("2026-12-07T18:00:00Z");
  it.each(["У меня завтра важная игра", "У Антона завтра важная игра"])("resolves child and parent tomorrow: %s", (text) => {
    expect(eventCalendar(text, source, now, "Europe/Moscow")).toMatchObject({
      sourceDate: "2026-12-06", eventDate: "2026-12-07", relativeDay: 0,
    });
  });
  it("the same event is yesterday only on the next calendar day", () => {
    expect(eventCalendar("Завтра важная игра", source, now + 86_400_000)).toMatchObject({ eventDate: "2026-12-07", relativeDay: -1 });
  });
  it("crossing local midnight is a new day, even after just two minutes", () => {
    const at = Date.parse("2026-12-06T21:01:00Z");
    expect(calendarDaysAgo("2026-12-06T20:59:00Z", at, "Europe/Moscow")).toBe(1);
    expect(eventCalendar("Завтра игра", "2026-12-06T20:59:00Z", at, "Europe/Moscow")).toMatchObject({ eventDate: "2026-12-07", relativeDay: 0 });
  });
  it("does not turn a future event into a completed one", () => {
    expect(eventCalendar("Завтра важная игра", "2026-12-07T08:00:00Z", now)).toMatchObject({ eventDate: "2026-12-08", relativeDay: 1 });
  });
  it.each(["В выходные игра", "Завтра игра, послезавтра тренировка", "Игра перенесена"])("leaves ambiguous timing unknown: %s", (text) => {
    expect(eventCalendar(text, source, now)).toMatchObject({ eventDate: null, relativeDay: null });
  });
  it("does not interpret tomorrow inside a longer word", () => {
    expect(eventCalendar("Завтрак перед игрой", source, now).eventDate).toBeNull();
  });
  it("invalid source dates never acquire an invented event date", () => {
    expect(eventCalendar("Завтра игра", "invalid", now).eventDate).toBeNull();
    expect(calendarDaysAgo("invalid", now)).toBeNull();
  });
  it("uses the device's day rather than the server UTC day", () => {
    expect(calendarDate(Date.parse("2026-12-07T01:00:00Z"), "America/New_York")).toBe("2026-12-06");
    expect(conversationTimeZone("invalid")).toBe("UTC");
  });
});