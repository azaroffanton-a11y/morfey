import { describe, expect, it } from "vitest";
import { parentContext, parentRequestSchema, dayKey, type ParentMessage } from "./parent-chat";

const message = (role: "user" | "assistant", text: string, date: string): ParentMessage => ({
  id: `${role}-${date}`,
  role,
  parts: [{ type: "text", text }],
  metadata: { createdAt: date },
});

describe("Parent context rules", () => {
  it("retains one continuous dated parent history including corrections", () => {
    const notes = parentContext([
      message("user", "Дедушку зовут Павел", "2026-11-23T18:00:00Z"),
      message("user", "Исправление: дедушку зовут Пётр", "2026-11-24T18:00:00Z"),
    ]);
    expect(notes).toEqual([
      { date: "2026-11-23T18:00:00Z", statement: "Дедушку зовут Павел" },
      { date: "2026-11-24T18:00:00Z", statement: "Исправление: дедушку зовут Пётр" },
    ]);
  });
  it("does not promote assistant inventions to facts about the child", () => {
    expect(
      parentContext([
        message("user", "На даче есть гараж", "2026-11-23T18:00:00Z"),
        message("assistant", "В гараже живёт волшебный дракон", "2026-11-23T18:01:00Z"),
      ]),
    ).toEqual([{ date: "2026-11-23T18:00:00Z", statement: "На даче есть гараж" }]);
  });
  it("rejects an owner supplied by the client", () => {
    expect(
      parentRequestSchema.safeParse({
        requestId: "9ab410c6-1f05-46c5-a411-1d88730c44d4",
        messageId: "msg_123",
        text: "Привет",
        userId: "another-account",
      }).success,
    ).toBe(false);
  });
  it("accepts UI message ids as text instead of requiring UUIDs", () => {
    expect(
      parentRequestSchema.parse({
        requestId: "9ab410c6-1f05-46c5-a411-1d88730c44d4",
        messageId: "msg_123",
        text: "Привет",
      }).messageId,
    ).toBe("msg_123");
  });
  it("groups messages by local calendar day, not by elapsed 24-hour intervals", () => {
    expect(dayKey("2026-11-23T12:00:00Z")).not.toBe(dayKey("2026-11-24T12:00:00Z"));
    expect(dayKey("2026-11-24T12:00:00Z")).toBe(dayKey("2026-11-24T12:30:00Z"));
  });
});
