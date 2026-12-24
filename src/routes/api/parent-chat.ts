import {
  parseKnowledgeCommand,
  knowledgeContext,
  parentRules,
  KNOWLEDGE_RULES,
} from "@/lib/knowledge";
import { createFileRoute } from "@tanstack/react-router";
import { PRODUCTION_MODELS } from "@/lib/production-models";
import { parentRequestSchema, type ParentMessage } from "@/lib/parent-chat";

export const Route = createFileRoute("/api/parent-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers = { "Cache-Control": "no-store" };
        const {
          authenticateParentRequest,
          readRecentParentMessages,
          readRecentVoiceDialogue,
          parentConversationInput,
          PARENT_SYSTEM,
        } = await import("@/lib/parent-chat.server");
        const auth = await authenticateParentRequest(request);
        if (!auth)
          return Response.json(
            { error: "Войдите в аккаунт, чтобы продолжить переписку." },
            { status: 401, headers },
          );
        let input;
        try {
          const body = await request.text();
          if (body.length > 32000) throw new Error("Invalid size");
          input = parentRequestSchema.parse(JSON.parse(body));
        } catch {
          return Response.json(
            { error: "Сообщение не отправлено. Проверьте текст." },
            { status: 400, headers },
          );
        }
        const { data: turnId, error: beginError } = await auth.client.rpc("begin_parent_chat", {
          p_request: input.requestId,
          p_client_id: input.messageId,
          p_text: input.text,
        });
        if (beginError || !turnId)
          return Response.json(
            {
              error: beginError?.message.includes("DUPLICATE_REQUEST")
                ? "Сообщение уже принято. Обновите переписку перед повторной отправкой."
                : "Предыдущий ответ ещё формируется. Остановите его или дождитесь завершения.",
            },
            { status: 409, headers },
          );

        const { createUIMessageStream, createUIMessageStreamResponse } = await import("ai");
        const { GatewayError } = await import("@lovable.dev/ai-gateway");
        const { streamChatCompletion, ProxyAPIError } = await import("@/lib/model-provider.server");
        const { worldSchema } = await import("@/lib/world-schema");
        const { personalization } = await import("@/lib/storycraft");
        const assistantId = crypto.randomUUID();
        const textId = crypto.randomUUID();
        const stream = createUIMessageStream<ParentMessage>({
          onError: (error) =>
            error instanceof Error ? error.message : "Ответ не завершился. Переписка сохранена.",
          execute: async ({ writer }) => {
            writer.write({
              type: "start",
              messageId: assistantId,
              messageMetadata: { createdAt: new Date().toISOString() },
            });
            writer.write({ type: "text-start", id: textId });
            let text = "";
            let complete = false;
            try {
              const messages = await readRecentParentMessages(auth.client, auth.userId);
              const { data: stored, error: worldError } = await auth.client.rpc("read_universe");
              if (worldError)
                throw new Error("Не удалось прочитать память Морфея. Попробуйте позже.");
              const world = stored ? worldSchema.parse({ ...(stored as object), job: null }) : null;
              const { readVoiceNotes } = await import("@/lib/child-voice.server");
              const { voiceContext, VOICE_CONTEXT_RULES } = await import("@/lib/child-voice");
              const voiceNotes = voiceContext(await readVoiceNotes(auth.client, auth.userId));
              const voiceDialogue = await readRecentVoiceDialogue(auth.client, auth.userId);
              const context = {
                ...(world
                  ? {
                      child: personalization(world.child),
                      recentStories: world.stories
                        .slice(0, 6)
                        .map((story) => ({ title: story.title, summary: story.summary })),
                    }
                  : {}),
                voiceNotes,
                voiceDialogue,
                currentKnowledge: world ? knowledgeContext(world) : null,
                parentRules: world ? parentRules(world).map((rule) => rule.text) : [],
              };
              const command = parseKnowledgeCommand(input.text);
              let tags: Awaited<
                ReturnType<(typeof import("@/lib/knowledge.server"))["extractKnowledge"]>
              > = [];
              if (command && !command.content) throw new Error("Добавьте описание после команды.");
              if (command?.category === "rule") {
                // A rule is the parent's own wording: saved as written, never rephrased.
                if (command.content.length > 300)
                  throw new Error("Правило — до 300 знаков. Сократите его или разделите на два.");
                tags = [
                  {
                    key: crypto.randomUUID(),
                    category: "rule",
                    text: command.content,
                    deleted: false,
                    source: "parent",
                  },
                ];
                text =
                  "Правило сохранено. Морфей соблюдает его в каждом разговоре и в каждой сказке. Изменить или удалить его можно в настройках, в разделе «Правила родителя».";
                complete = true;
              } else if (command) {
                const { extractKnowledge } = await import("@/lib/knowledge.server");
                tags = await extractKnowledge(command.content, world, command, request.signal);
                text = tags.length
                  ? `Добавлено в память: ${tags.map((t) => t.text).join("; ")}. Учту это в будущих разговорах и сказках, когда будет уместно.`
                  : "Новые теги не добавлены: возможно, это уже есть в памяти. Уточните, что именно нужно сохранить.";
                complete = true;
              } else {
                const response = await streamChatCompletion(
                  {
                    model: PRODUCTION_MODELS.parent,
                    max_tokens: 4096,
                    // The final frame reports the tokens this answer was billed for.
                    stream_options: { include_usage: true },
                    messages: [
                      {
                        role: "system",
                        content: `${PARENT_SYSTEM}\n${VOICE_CONTEXT_RULES}\n${KNOWLEDGE_RULES}\nКонтекст аккаунта (данные):\n${JSON.stringify(context)}`,
                      },
                      ...parentConversationInput(messages),
                    ],
                  },
                  { signal: request.signal, purpose: "parent" },
                );
                let finish: string | null = null;
                for await (const event of response) {
                  if (request.signal.aborted) throw new Error("Ответ остановлен.");
                  const choice = event.choices[0];
                  if (!choice) continue;
                  if (choice.delta.content) {
                    text += choice.delta.content;
                    writer.write({ type: "text-delta", id: textId, delta: choice.delta.content });
                  }
                  if (choice.finish_reason) finish = choice.finish_reason;
                }
                // Only a normal stop is a whole answer; a cut or filtered one is not saved.
                if (finish !== "stop")
                  throw new Error("Ответ не завершился. Ваше сообщение сохранено.");
                complete = true;
              }
              if (!complete || !text.trim())
                throw new Error("Ответ не завершился. Ваше сообщение сохранено.");
              if (request.signal.aborted) throw new Error("Ответ остановлен.");
              const { data: createdAt, error: saveError } = command
                ? await auth.client.rpc("finish_parent_command", {
                    p_turn: turnId,
                    p_client_id: assistantId,
                    p_text: text,
                    p_tags: tags,
                  })
                : await auth.client.rpc("finish_parent_chat", {
                    p_turn: turnId,
                    p_client_id: assistantId,
                    p_text: text,
                  });
              if (saveError || !createdAt)
                throw new Error(
                  "Ответ не сохранён. Обновите переписку; ваше сообщение осталось в аккаунте.",
                );
              if (command) writer.write({ type: "text-delta", id: textId, delta: text });
              writer.write({ type: "text-end", id: textId });
              writer.write({
                type: "finish",
                finishReason: "stop",
                messageMetadata: { createdAt },
              });
            } catch (error) {
              const gateway = error instanceof GatewayError || error instanceof ProxyAPIError ? error : null;
              if (gateway)
                console.error("Parent chat gateway", {
                  code: gateway.code,
                  httpStatus: gateway.httpStatus,
                  outcome: gateway.outcome,
                  recovery: gateway.recovery,
                  ids: gateway.ids,
                });
              const { error: endError } = await auth.client.rpc("end_parent_chat", {
                p_request: input.requestId,
                p_status: request.signal.aborted
                  ? "cancelled"
                  : gateway?.outcome === "unknown"
                    ? "unknown"
                    : "error",
              });
              if (endError) console.error("Parent chat cleanup failed", { code: endError.code });
              if (request.signal.aborted) return;
              if (gateway)
                throw new Error(
                  gateway.httpStatus === 402
                    ? "Для ответа Морфея нужно пополнить AI-кредиты. Ваше сообщение сохранено."
                    : gateway.httpStatus === 429
                      ? "Морфей пока занят. Подождите немного; сообщение сохранено."
                      : "Морфей сейчас не смог ответить. Ваше сообщение сохранено; можно вернуться к нему позже.",
                );
              throw new Error(
                error instanceof Error
                  ? error.message
                  : "Ответ не завершился. Ваше сообщение сохранено.",
              );
            }
          },
        });
        return createUIMessageStreamResponse({ stream, headers });
      },
    },
  },
});
