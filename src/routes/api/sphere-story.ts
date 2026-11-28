import { createFileRoute } from "@tanstack/react-router";
import { storyRequestSchema } from "@/lib/sphere-story";

// Writing a story takes longer than a silent connection survives. The response stays
// alive with empty lines and ends with one JSON line; the request row remains the
// source of truth, so a dropped connection never loses or repeats a story.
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
        const encoder = new TextEncoder();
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
            void runSphereStory(
              { supabase: auth.client, userId: auth.userId },
              requestId,
              (scene) => write(`${JSON.stringify(scene)}\n`),
            )
              .then(
                (result) => result,
                (problem: unknown) => ({
                  error: problem instanceof Error ? problem.message : "Сказка пока не готова.",
                }),
              )
              .then((result) => {
                clearInterval(beat);
                write(`${JSON.stringify(result)}\n`);
                try {
                  controller.close();
                } catch {
                  // Already closed by the listener.
                }
              });
          },
        });
        return new Response(stream, {
          headers: { ...headers, "Content-Type": "application/x-ndjson; charset=utf-8" },
        });
      },
    },
  },
});
