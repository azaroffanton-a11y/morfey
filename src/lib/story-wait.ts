import { supabase } from "@/integrations/supabase/client";
import { earlySceneSchema, type EarlyScene } from "./story-stream";

// A definite answer that this story will not arrive; anything else is uncertainty.
export class StoryFailed extends Error {}

type Opened = { storyId: string } | { running: true };
type RequestRow = { id: string; status: string; story_id: string | null } | null | undefined;

export const STORY_POLL_MS = 2500;
export const STORY_WAIT_LIMIT_MS = 6 * 60_000;

// The saved request decides the outcome. The open connection only delivers it sooner:
// when it drops, waiting continues until the request is saved, failed or overdue.
export function waitForStory(
  requestId: string,
  io: {
    open: (requestId: string) => Promise<Opened>;
    poll: () => Promise<RequestRow>;
    intervalMs?: number;
    limitMs?: number;
  },
) {
  return new Promise<{ storyId: string }>((resolve, reject) => {
    let settled = false;
    const finish = () => {
      if (settled) return false;
      settled = true;
      clearInterval(timer);
      clearTimeout(limit);
      return true;
    };
    const done = (storyId: string) => {
      if (finish()) resolve({ storyId });
    };
    const fail = (problem: StoryFailed) => {
      if (finish()) reject(problem);
    };
    const timer = setInterval(() => {
      void io.poll().then(
        (row) => {
          if (!row || row.id !== requestId) return;
          if (row.status === "saved" && row.story_id) done(row.story_id);
          else if (row.status === "error")
            fail(new StoryFailed("Сказка не получилась. Можно попросить Сферу ещё раз."));
        },
        () => {},
      );
    }, io.intervalMs ?? STORY_POLL_MS);
    const limit = setTimeout(
      () => fail(new StoryFailed("Сказка пока не готова. Попробуйте ещё раз.")),
      io.limitMs ?? STORY_WAIT_LIMIT_MS,
    );
    void io.open(requestId).then(
      (result) => {
        if ("storyId" in result) done(result.storyId);
      },
      (problem: unknown) => {
        if (problem instanceof StoryFailed) fail(problem);
      },
    );
  });
}

export async function openStory(
  requestId: string,
  onFirstScene?: (scene: EarlyScene) => void,
): Promise<Opened> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new StoryFailed("Войдите в аккаунт через замочек.");
  const response = await fetch("/api/sphere-story", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ requestId }),
  });
  let result: { storyId?: unknown; running?: unknown; error?: unknown } = {};
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Story connection has no body");
  const decoder = new TextDecoder();
  let pending = "";
  let delivered = false;
  function line(text: string) {
    if (!text.trim()) return;
    try {
      const parsed: unknown = JSON.parse(text);
      const early = earlySceneSchema.safeParse(parsed);
      if (early.success) {
        if (!delivered && early.data.requestId === requestId) {
          delivered = true;
          onFirstScene?.(early.data);
        }
      } else if (parsed && typeof parsed === "object") result = parsed;
    } catch {
      /* Heartbeats and truncated frames are not a saved outcome. */
    }
  }
  while (true) {
    const chunk = await reader.read();
    pending += decoder.decode(chunk.value, { stream: !chunk.done });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    lines.forEach(line);
    if (chunk.done) {
      line(pending);
      break;
    }
  }
  if (typeof result.storyId === "string") return { storyId: result.storyId };
  if (result.running === true) return { running: true };
  if (typeof result.error === "string" && response.status < 500)
    throw new StoryFailed(result.error);
  throw new Error("Story connection ended without an answer");
}

export function awaitSphereStory(
  requestId: string,
  poll: () => Promise<RequestRow>,
  onFirstScene?: (scene: EarlyScene) => void,
) {
  return waitForStory(requestId, { open: (id) => openStory(id, onFirstScene), poll });
}
