import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowUp, RotateCcw, Square, Plus, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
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
import { KnowledgeSheet } from "@/components/KnowledgeSheet";
import { AccountSettingsSheet } from "@/components/AccountSettingsSheet";
import { StoryMessage } from "@/components/StoryMessage";
import { COMMANDS, type ParentCommand } from "@/lib/knowledge";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MemoryText, highlightChildren } from "@/components/MemoryText";
import { buildJournal, memoryTerms } from "@/lib/journal";
import { supabase } from "@/integrations/supabase/client";
import { cancelParentResponse, loadParentChat } from "@/lib/parent-chat.functions";
import {
  dayKey,
  dayLabel,
  messageText,
  parentMetadataSchema,
  type ParentMessage,
} from "@/lib/parent-chat";

type History = Awaited<ReturnType<typeof loadParentChat>>;

export function ParentChat({ owner, history }: { owner: string; history: History }) {
  const cancel = useServerFn(cancelParentResponse);
  const reload = useServerFn(loadParentChat);
  const world = history.world;
  const queryClient = useQueryClient();
  const terms = useMemo(() => memoryTerms(world), [world]);
  const markdownComponents = useMemo(
    () => ({
      p: ({ children }: { children?: React.ReactNode }) => (
        <p>{highlightChildren(children, terms)}</p>
      ),
      li: ({ children }: { children?: React.ReactNode }) => (
        <li>{highlightChildren(children, terms)}</li>
      ),
    }),
    [terms],
  );
  const textarea = useRef<HTMLTextAreaElement>(null);
  const requestId = useRef<string | null>(null);
  const [activeRequest, setActiveRequest] = useState(history.activeRequest);
  const [draft, setDraft] = useState("");
  const [command, setCommand] = useState<ParentCommand | null>(null);
  const [showCommands, setShowCommands] = useState(false);
  const reduced = useReducedMotion();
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
  const { messages, setMessages, sendMessage, status, error, stop, clearError } =
    useChat<ParentMessage>({
      id: `parent-${owner}`,
      messages: history.messages,
      messageMetadataSchema: parentMetadataSchema,
      transport,
      onFinish: () => {
        requestId.current = null;
        setActiveRequest(null);
        void queryClient.invalidateQueries({ queryKey: ["parent-chat", owner] });
      },
      onError: () => {
        setActiveRequest(null);
      },
    });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (busy) return;
    setMessages((current) => {
      const merged = new Map(current.map((message) => [message.id, message]));
      for (const message of history.messages) merged.set(message.id, message);
      return [...merged.values()].sort(
        (a, b) => Date.parse(a.metadata?.createdAt ?? "") - Date.parse(b.metadata?.createdAt ?? ""),
      );
    });
    setActiveRequest(history.activeRequest);
  }, [history.messages, history.activeRequest, busy, setMessages]);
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
    setCommand(null);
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
  const timeline = buildJournal(messages, history.voiceNotes, history.storyRequests, world);
  const lastUser = messages.filter((message) => message.role === "user").at(-1);
  const showThinking =
    status === "submitted" ||
    (status === "streaming" && !messageText(messages.at(-1) ?? { parts: [] }).trim());

  return (
    <main
      className="parent-screen"
      onClickCapture={(event) => {
        if (reduced || !(event.target instanceof Element)) return;
        if (!event.target.closest("button, a")) return;
        try {
          navigator.vibrate?.(10);
        } catch {
          /* Optional tactile feedback never blocks a control. */
        }
      }}
    >
      <div className="journal-sky" aria-hidden="true">
        {Array.from({ length: 14 }, (_, index) => (
          <i key={index} />
        ))}
      </div>
      <header className="parent-header">
        <div className="parent-nav-island">
          <KnowledgeSheet world={world} />
          <div className="parent-heading">
            <h1>
              <span className="parent-emblem" aria-hidden="true" />
              Сфера
            </h1>
            <span>{world.child.name.trim() || "Ребёнок"}</span>
          </div>
          <div className="parent-header-right">
            <Button variant="sphere" size="icon" asChild className="parent-header-button">
              <Link to="/dashboard" aria-label="Вернуться к Сфере" title="Вернуться к Сфере">
                <ArrowLeft size={20} />
              </Link>
            </Button>
            <AccountSettingsSheet />
          </div>
        </div>
      </header>
      <Conversation className="parent-conversation edge-fade" aria-label="Переписка со Сферой">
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
              <Message
                from={item.author === "parent" ? "user" : "assistant"}
                className={`parent-message journal-${item.author} ${item.kind === "event" ? "journal-event" : ""}`}
                data-entry-kind={item.kind}
                data-entry-id={item.id}
              >
                <span className="parent-message-author">
                  {item.author === "child"
                    ? world.child.name.trim() || "Ребёнок"
                    : item.author === "parent"
                      ? "Родитель"
                      : "Сфера"}
                </span>
                <MessageContent className="parent-message-content">
                  {item.kind === "story" ? (
                    <StoryMessage text={item.text} terms={terms} />
                  ) : item.message?.role === "assistant" ? (
                    <MessageResponse
                      key={JSON.stringify(terms)}
                      components={markdownComponents}
                      isAnimating={status === "streaming" && item.id === messages.at(-1)?.id}
                    >
                      {item.text}
                    </MessageResponse>
                  ) : (
                    <p className="whitespace-pre-wrap">
                      <MemoryText text={item.text} terms={terms} />
                    </p>
                  )}
                </MessageContent>
                <MessageActions className="parent-message-actions">
                  <time dateTime={item.date}>
                    {new Intl.DateTimeFormat("ru-RU", {
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(new Date(item.date))}
                  </time>
                </MessageActions>
              </Message>
            </Fragment>
          ))}
          {(showThinking || activeRequest) && (
            <Message from="assistant" className="parent-message journal-sphere">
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
        <AnimatePresence initial={false}>
          {showCommands && (
            <motion.div
              className="parent-command-list no-scrollbar"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reduced ? 0 : 0.3 }}
              aria-label="Команды Сфере"
            >
              {COMMANDS.map((c) => (
                <Button
                  key={c.label}
                  variant="tag"
                  disabled={busy || Boolean(activeRequest)}
                  onClick={() => {
                    setCommand(c);
                    textarea.current?.focus({ preventScroll: true });
                  }}
                  className="parent-command"
                >
                  <Plus size={13} />
                  {c.label}
                </Button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <PromptInput
          className="parent-composer"
          maxFiles={0}
          onSubmit={({ text }) => submit(command ? `${command.label}: ${text}` : text)}
        >
          {command && (
            <div className="composer-command">
              <span>{command.label}</span>
              <Button
                variant="ghost"
                type="button"
                size="icon"
                aria-label="Убрать команду"
                title="Убрать команду"
                onClick={() => setCommand(null)}
              >
                <X size={14} />
              </Button>
            </div>
          )}
          <div className="composer-row">
            <Button
              variant="ghost"
              type="button"
              size="icon"
              className="composer-plus"
              aria-label="Показать команды"
              title="Команды Сфере"
              aria-expanded={showCommands}
              onClick={() => setShowCommands(!showCommands)}
            >
              <Plus size={22} />
            </Button>
            <PromptInputTextarea
              ref={textarea}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={
                command
                  ? command.category === "fact"
                    ? "Что важно запомнить?"
                    : command.category === "interest"
                      ? "Чем увлекается ребёнок?"
                      : "Что Сфере стоит знать о ребёнке?"
                  : "Сообщение Сфере…"
              }
              aria-label="Сообщение Сфере"
              maxLength={command ? 5800 : 6000}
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
          </div>
        </PromptInput>
      </footer>
    </main>
  );
}
