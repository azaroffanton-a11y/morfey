import { createFileRoute } from "@tanstack/react-router";
import { storyRequestSchema } from "@/lib/sphere-story";

// Writing a story takes longer than a silent connection survives. The response stays
// alive with empty lines and ends with one JSON line; the request row remains the
// source of truth. The host stops this work soon after the listener disconnects, so a
// story that cannot finish within that grace is closed as failed instead of being left
// "running" with nobody writing it.
const DISCONNECT_GRACE_MS = 12_000;
export const Route = createFileRoute("/api/sphere-story")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers = { "Cache-Control": "no-store" };
        const { authenticateParentRequest } = await import("@/lib/parent-chat.server");
        const auth = await authenticateParentRequest(request);
        if (!auth)
          return Response.json(
            { error: "Войдите в аккаунт через замочек." },
            { status: 401, headers },
          );
        let requestId: string;
        try {
          requestId = storyRequestSchema.parse(await request.json()).requestId;
        } catch {
          return Response.json({ error: "Просьба о сказке не найдена." }, { status: 400, headers });
        }
        const { runSphereStory } = await import("@/lib/sphere-story.server");
        const { keepAlive } = await import("@/lib/execution-context.server");
        const { eveningLog, shortId } = await import("@/lib/evening-log.server");
        // The tale's milestones as the listener's connection sees them.
        const began = Date.now();
        const tale = (phase: string) =>
          eveningLog("tale", { request: shortId(requestId), phase, ms: Date.now() - began });
        tale("asked");
        const encoder = new TextEncoder();
        const abandoned = new AbortController();
        let grace: ReturnType<typeof setTimeout> | undefined;
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const write = (text: string) => {
              try {
                controller.enqueue(encoder.encode(text));
              } catch {
                // The listener left; the story is still finished and saved.
              }
            };
            write("\n");
            const beat = setInterval(() => write("\n"), 5000);
            const work = runSphereStory(
              { supabase: auth.client, userId: auth.userId },
              requestId,
              (scene) => {
                tale("opening_sent");
                write(`${JSON.stringify(scene)}\n`);
              },
              abandoned.signal,
            )
              .then(
                (result) => result,
                (problem: unknown) => ({
                  error: problem instanceof Error ? problem.message : "Сказка пока не готова.",
                }),
              )
              .then((result) => {
                clearInterval(beat);
                clearTimeout(grace);
                tale("error" in result ? "failed" : "running" in result ? "already_running" : "saved");
                write(`${JSON.stringify(result)}\n`);
                try {
                  controller.close();
                } catch {
                  // Already closed by the listener.
                }
              });
            keepAlive(work);
          },
          cancel() {
            // The listener left: a nearly finished story is still saved, any other is
            // stopped while there is time left to record that it failed.
            tale("listener_left");
            grace = setTimeout(() => abandoned.abort(), DISCONNECT_GRACE_MS);
          },
        });
        return new Response(stream, {
          headers: { ...headers, "Content-Type": "application/x-ndjson; charset=utf-8" },
        });
      },
    },
  },
});
