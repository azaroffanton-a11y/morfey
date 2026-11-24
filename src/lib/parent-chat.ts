import type { UIMessage } from "ai";
import { z } from "zod";

export const parentRequestSchema = z
  .object({
    requestId: z.string().uuid(),
    messageId: z.string().min(1).max(128),
    text: z.string().trim().min(1).max(6000),
  })
  .strict();

export const parentMetadataSchema = z.object({ createdAt: z.string().datetime({ offset: true }) });
export type ParentMessage = UIMessage<z.infer<typeof parentMetadataSchema>>;

export const textPartsSchema = z
  .array(z.object({ type: z.literal("text"), text: z.string() }))
  .min(1);
export type StoredParentMessage = {
  id: string;
  role: "user" | "assistant";
  parts: z.infer<typeof textPartsSchema>;
  metadata: { createdAt: string };
};

export function messageText(message: Pick<ParentMessage, "parts">): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n");
}

// Keep original dated statements, including corrections. Assistant guesses are never child facts.
export function parentContext(messages: ParentMessage[]) {
  return messages
    .filter((message) => message.role === "user")
    .map((message) => ({
      date: message.metadata?.createdAt ?? null,
      statement: messageText(message),
    }));
}

export function dayKey(date: string): string {
  const value = new Date(date);
  return `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;
}

export function dayLabel(date: string, now = new Date()): string {
  if (dayKey(date) === dayKey(now.toISOString())) return "Сегодня";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey(date) === dayKey(yesterday.toISOString())) return "Вчера";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    ...(new Date(date).getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  }).format(new Date(date));
}
