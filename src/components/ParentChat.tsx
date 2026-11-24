import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, BookOpen, Copy, RotateCcw, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { ParentTools } from "@/components/ParentTools";
import { supabase } from "@/integrations/supabase/client";
import { cancelParentResponse, loadParentChat } from "@/lib/parent-chat.functions";
import {
  dayKey,
  dayLabel,
  messageText,
  parentMetadataSchema,
  type ParentMessage,
} from "@/lib/parent-chat";
import { useUniverse } from "@/lib/store";
import background from "@/assets/quiet-night.asset.json";

type History = Awaited<ReturnType<typeof loadParentChat>>;

export function ParentChat({ owner, history }: { owner: string; history: History }) {
  const cancel = useServerFn(cancelParentResponse);
  const reload = useServerFn(loadParentChat);
  const world = useUniverse();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const requestId = useRef<string | null>(null);
  const [activeRequest, setActiveRequest] = useState(history.activeRequest);
  const [draft, setDraft] = useState("");
  const [toolError, setToolError] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const transport = useMemo(
    () =>
      new DefaultChatTransport<ParentMessage>({
        api: "/api/parent-chat",
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          if (!data.session) throw new Error("Войдите в аккаунт, чтобы продолжить переписку.");
          return { Authorization: `Bearer ${data.session.access_token}` };
        },
        prepareSendMessagesRequest: ({ messages, body }) => {
          const last = messages.filter((message) => message.role === "user").at(-1);
          const id = body?.["requestId"];
          if (!last || typeof id !== "string") throw new Error("Сообщение не отправлено.");
          return { body: { requestId: id, messageId: last.id, text: messageText(last) } };
        },
        fetch: async (input, init) => {
          const response = await fetch(input, init);
          if (!response.ok) {
            let explanation = "Не удалось отправить сообщение. Попробуйте позже.";
            try {
              const body: unknown = await response.json();
              if (
                body &&
                typeof body === "object" &&
                "error" in body &&
                typeof body.error === "string"
              )
                explanation = body.error;
            } catch {
              /* Keep a safe explanation for proxy or network failures. */
            }
            throw new Error(explanation);
          }
          return response;
        },
      }),
    [],
  );
  const { messages, sendMessage, status, error, stop, clearError } = useChat<ParentMessage>({
    id: `parent-${owner}`,
    messages: history.messages,
    messageMetadataSchema: parentMetadataSchema,
    transport,
    onFinish: () => {
      requestId.current = null;
      setActiveRequest(null);
    },
    onError: () => {
      setActiveRequest(null);
    },
  });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        active === textarea.current ||
        active.getAttribute("aria-label") === "Отправить сообщение"
      )
        textarea.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [status]);
  useEffect(
    () => () => {
      void stop();
    },
    [stop],
  );

  function submit(text: string, previous?: ParentMessage) {
    if (!text.trim() || busy || activeRequest || stopping) return;
    clearError();
    setToolError(null);
    setDraft("");
    const id = crypto.randomUUID();
    requestId.current = id;
    void sendMessage(
      {
        text: text.trim(),
        metadata: previous?.metadata ?? { createdAt: new Date().toISOString() },
        ...(previous ? { messageId: previous.id } : {}),
      },
      { body: { requestId: id } },
    );
    textarea.current?.focus({ preventScroll: true });
  }
  async function stopResponse() {
    setStopping(true);
    setToolError(null);
    const id = requestId.current ?? activeRequest;
    await stop();
    try {
      if (id) await cancel({ data: { requestId: id } });
      const latest = await reload();
      setActiveRequest(latest.activeRequest);
      requestId.current = null;
    } catch (problem) {
      setToolError(problem instanceof Error ? problem.message : "Не удалось остановить ответ.");
    } finally {
      setStopping(false);
      textarea.current?.focus({ preventScroll: true });
    }
  }
  async function copy(message: ParentMessage) {
    try {
      await navigator.clipboard.writeText(messageText(message));
      toast.success("Сообщение скопировано");
    } catch {
      toast.error("Не удалось скопировать сообщение");
    }
  }
  const timeline = [
    ...messages
      .filter((message) => message.role !== "assistant" || messageText(message).trim())
      .map((message) => ({
        kind: "message" as const,
        id: message.id,
        date: message.metadata?.createdAt ?? new Date().toISOString(),
        message,
      })),
    ...world.stories.map((story) => ({
      kind: "story" as const,
      id: `story-${story.id}`,
      date: story.createdAt,
      story,
    })),
    ...history.voiceNotes
      .filter((note) => note.caller_text.trim())
      .map((note) => ({
        kind: "voice" as const,
        id: `voice-${note.id}`,
        date: note.created_at,
        note,
      })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const lastUser = messages.filter((message) => message.role === "user").at(-1);
  const showThinking =
    status === "submitted" ||
    (status === "streaming" && !messageText(messages.at(-1) ?? { parts: [] }).trim());

  return (
    <main className="parent-screen">
      <img src={background.url} alt="" aria-hidden="true" className="parent-backdrop" />
      <header className="parent-header">
        <Button variant="sphere" size="icon" asChild className="parent-header-button">
          <Link to="/dashboard" aria-label="Вернуться к Сфере" title="Вернуться к Сфере">
            <ArrowLeft />
          </Link>
        </Button>
        <div className="parent-heading">
          <span className="parent-emblem" aria-hidden="true" />
          <div>
            <h1>Сфера</h1>
            <p>Для родителей</p>
          </div>
        </div>
        <ParentTools onError={setToolError} />
      </header>
      <Conversation className="parent-conversation" aria-label="Переписка со Сферой">
        <ConversationContent className="parent-transcript">
          {timeline.length === 0 && (
            <ConversationEmptyState className="parent-empty">
              <span className="parent-emblem parent-emblem-large" aria-hidden="true" />
              <h2>Я рядом.</h2>
              <p>О чём поговорим?</p>
            </ConversationEmptyState>
          )}
          {timeline.map((item, index) => (
            <Fragment key={item.id}>
              {(index === 0 ||
                dayKey(timeline[index - 1]?.date ?? item.date) !== dayKey(item.date)) && (
                <div className="parent-day">
                  <time dateTime={item.date}>{dayLabel(item.date)}</time>
                </div>
              )}
              {item.kind === "story" ? (
                <Button variant="sphere" asChild className="parent-story-link">
                  <Link to="/story/$id" params={{ id: item.story.id }}>
                    <BookOpen />
                    <span>
                      <small>Сказка</small>
                      <strong>{item.story.title}</strong>
                    </span>
                    <ArrowUp className="parent-story-arrow" />
                  </Link>
                </Button>
              ) : item.kind === "voice" ? (
                <Message from="user" className="parent-message">
                  <span className="parent-message-author">Разговор со Сферой</span>
                  <MessageContent className="parent-message-content">
                    <p className="whitespace-pre-wrap">{item.note.caller_text}</p>
                  </MessageContent>
                </Message>
              ) : (
                <Message from={item.message.role} className="parent-message">
                  {item.message.role === "assistant" && (
                    <span className="parent-message-author">Сфера</span>
                  )}
                  <MessageContent className="parent-message-content">
                    {item.message.parts.map(
                      (part, partIndex) =>
                        part.type === "text" && (
                          <MessageResponse
                            key={partIndex}
                            isAnimating={
                              status === "streaming" && item.message.id === messages.at(-1)?.id
                            }
                          >
                            {part.text}
                          </MessageResponse>
                        ),
                    )}
                  </MessageContent>
                  <MessageActions className="parent-message-actions">
                    <time dateTime={item.date}>
                      {new Intl.DateTimeFormat("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(item.date))}
                    </time>
                    {messageText(item.message).trim() && (
                      <MessageAction
                        tooltip="Копировать"
                        label="Копировать сообщение"
                        onClick={() => void copy(item.message)}
                      >
                        <Copy className="size-3" />
                      </MessageAction>
                    )}
                  </MessageActions>
                </Message>
              )}
            </Fragment>
          ))}
          {(showThinking || activeRequest) && (
            <Message from="assistant" className="parent-message">
              <span className="parent-message-author">Сфера</span>
              <Shimmer className="parent-thinking">Думаю…</Shimmer>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton
          aria-label="К последнему сообщению"
          title="К последнему сообщению"
          className="parent-scroll-button"
        />
      </Conversation>
      <footer className="parent-composer-area">
        {(error || toolError) && (
          <div className="parent-chat-error" role="alert">
            <p>{toolError ?? error?.message}</p>
            {error && lastUser && !busy && !activeRequest && (
              <Button
                variant="sphere"
                size="icon"
                aria-label="Повторить ответ"
                title="Повторить ответ"
                onClick={() => submit(messageText(lastUser), lastUser)}
              >
                <RotateCcw />
              </Button>
            )}
          </div>
        )}
        {activeRequest && !busy && (
          <div className="parent-recovery">
            <span>Ответ ещё формируется</span>
            <Button
              variant="sphere"
              size="icon"
              disabled={stopping}
              aria-label="Остановить предыдущий ответ"
              title="Остановить предыдущий ответ"
              onClick={() => void stopResponse()}
            >
              <Square />
            </Button>
          </div>
        )}
        <PromptInput className="parent-composer" maxFiles={0} onSubmit={({ text }) => submit(text)}>
          <PromptInputTextarea
            ref={textarea}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Сообщение Сфере…"
            aria-label="Сообщение Сфере"
            autoFocus
            maxLength={6000}
          />
          <PromptInputFooter className="parent-composer-footer">
            <PromptInputSubmit
              className="parent-submit"
              status={status}
              disabled={stopping || Boolean(activeRequest) || (!busy && !draft.trim())}
              onStop={() => void stopResponse()}
              aria-label={busy ? "Остановить ответ" : "Отправить сообщение"}
              title={busy ? "Остановить ответ" : "Отправить сообщение"}
            >
              {busy ? <Square /> : <ArrowUp />}
            </PromptInputSubmit>
          </PromptInputFooter>
        </PromptInput>
      </footer>
    </main>
  );
}
