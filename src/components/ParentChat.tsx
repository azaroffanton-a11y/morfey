import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { ClientOnly, useNavigate, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ArrowUp, RotateCcw, Square, Plus, X } from "lucide-react";
import { useStickToBottomContext } from "use-stick-to-bottom";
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
import { buildJournal, journalDays, journalWindow, memoryTerms } from "@/lib/journal";
import { fullWindowHeight, journalBox } from "@/lib/journal-viewport";
import { supabase } from "@/integrations/supabase/client";
import { cancelParentResponse, loadParentChat } from "@/lib/parent-chat.functions";
import { dayLabel, messageText, parentMetadataSchema, type ParentMessage } from "@/lib/parent-chat";

type History = Awaited<ReturnType<typeof loadParentChat>>;

const SphereScene = lazy(() => import("@/components/SphereScene"));

function JournalSphere() {
  const level = useRef(0);
  const pulse = useRef(0);
  return (
    <div className="parent-mini-sphere" aria-hidden="true">
      <ClientOnly>
        <Suspense fallback={null}>
          <SphereScene state="resting" level={level} pulse={pulse} compact />
        </Suspense>
      </ClientOnly>
    </div>
  );
}

function JournalDate({ onDate }: { onDate: (date: string) => void }) {
  const { scrollRef } = useStickToBottomContext();
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const update = () => {
      const sections = Array.from(scroller.querySelectorAll<HTMLElement>("[data-journal-date]"));
      const line = scroller.getBoundingClientRect().top + 64;
      const atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4;
      const active = atBottom
        ? sections.at(-1)
        : sections.find((section) => section.getBoundingClientRect().bottom > line);
      const date = active?.dataset["journalDate"];
      if (date) onDate(date);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  });
  return null;
}

// Earlier entries join the top as the reader nears it; the lines on screen stay where they are.
function EarlierEntries({
  first,
  more,
  onMore,
}: {
  first: string | undefined;
  more: boolean;
  onMore: () => void;
}) {
  const { scrollRef } = useStickToBottomContext();
  const before = useRef<number | null>(null);
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || before.current === null) return;
    scroller.scrollTop += scroller.scrollHeight - before.current;
    before.current = null;
  }, [first, scrollRef]);
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller || !more) return;
    const check = () => {
      if (before.current !== null || scroller.scrollTop > 700) return;
      before.current = scroller.scrollHeight;
      onMore();
    };
    scroller.addEventListener("scroll", check, { passive: true });
    return () => scroller.removeEventListener("scroll", check);
  }, [first, more, onMore, scrollRef]);
  return null;
}

// Keeps the latest lines above the composer when the visible area changes (the keyboard
// opening or closing), and hands the composer an instant jump to the end.
function LatestInView({ jump }: { jump: { current: (() => void) | null } }) {
  const { scrollRef, scrollToBottom } = useStickToBottomContext();
  useEffect(() => {
    jump.current = () => void scrollToBottom("instant");
    const scroller = scrollRef.current;
    if (!scroller) return;
    let pinned = true;
    let height = scroller.clientHeight;
    const note = () => {
      pinned = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48;
    };
    const observer = new ResizeObserver(() => {
      if (scroller.clientHeight === height) return;
      height = scroller.clientHeight;
      if (pinned) scroller.scrollTop = scroller.scrollHeight;
    });
    note();
    scroller.addEventListener("scroll", note, { passive: true });
    observer.observe(scroller);
    return () => {
      jump.current = null;
      scroller.removeEventListener("scroll", note);
      observer.disconnect();
    };
  }, [jump, scrollRef, scrollToBottom]);
  return null;
}

export function ParentChat({ owner, history }: { owner: string; history: History }) {
  const cancel = useServerFn(cancelParentResponse);
  const reload = useServerFn(loadParentChat);
  const world = history.world;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [opened] = useState(() => Date.now());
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
  const chip = useRef<HTMLDivElement>(null);
  const [indent, setIndent] = useState(0);
  // The chosen hint sits on the first line; typed text starts right after it.
  useLayoutEffect(() => {
    const element = chip.current;
    if (!command || !element) {
      setIndent(0);
      return;
    }
    const measure = () => setIndent(Math.ceil(element.getBoundingClientRect().width) + 8);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [command]);
  // Phones lay the keyboard over the page: the pinned screen rises above it while the
  // parent types, and otherwise fills the whole window (see journal-viewport).
  const screen = useRef<HTMLElement>(null);
  useEffect(() => {
    const view = window.visualViewport;
    const element = screen.current;
    if (!view || !element) return;
    const installed = window.matchMedia("(display-mode: standalone)").matches;
    let full = window.innerHeight;
    let width = window.innerWidth;
    let frame = 0;
    const apply = () => {
      frame = 0;
      if (Math.abs(view.scale - 1) > 0.01) return;
      const active = document.activeElement;
      const typing =
        active instanceof HTMLElement &&
        element.contains(active) &&
        (active.matches("textarea, input") || active.isContentEditable);
      full = fullWindowHeight(full, window.innerHeight, {
        installed,
        typing,
        turned: window.innerWidth !== width,
      });
      width = window.innerWidth;
      const box = journalBox({ full, view, typing, installed });
      if (box.height === null) element.style.removeProperty("--journal-viewport-height");
      else element.style.setProperty("--journal-viewport-height", `${box.height}px`);
      element.style.setProperty("--journal-viewport-top", `${box.top}px`);
      // The keyboard covers the home indicator, so the composer drops its bottom inset.
      element.dataset["keyboard"] = String(box.keyboard);
    };
    const follow = () => {
      frame ||= requestAnimationFrame(apply);
    };
    apply();
    view.addEventListener("resize", follow);
    view.addEventListener("scroll", follow);
    window.addEventListener("resize", follow);
    element.addEventListener("focusin", follow);
    element.addEventListener("focusout", follow);
    return () => {
      cancelAnimationFrame(frame);
      view.removeEventListener("resize", follow);
      view.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      element.removeEventListener("focusin", follow);
      element.removeEventListener("focusout", follow);
    };
  }, []);
  const reduced = useReducedMotion();
  useEffect(() => {
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const screen = document.querySelector<HTMLElement>(".parent-screen");
    const context = document.createElement("canvas").getContext("2d");
    if (!theme || !screen || !context) return;
    const previous = theme.content;
    context.fillStyle = getComputedStyle(screen).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    if (r === undefined || g === undefined || b === undefined) return;
    theme.content = `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
    return () => {
      theme.content = previous;
    };
  }, []);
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
  const jumpToLatest = useRef<(() => void) | null>(null);
  // The account is the source of truth: a message it once held and no longer returns was
  // deleted (the journal was cleared, here or on another device) and leaves the screen.
  const saved = useRef(new Set<string>());
  useEffect(() => {
    if (busy) return;
    const present = new Set(history.messages.map((message) => message.id));
    setMessages((current) => {
      const merged = new Map(
        current
          .filter((message) => present.has(message.id) || !saved.current.has(message.id))
          .map((message) => [message.id, message]),
      );
      for (const message of history.messages) merged.set(message.id, message);
      for (const id of present) saved.current.add(id);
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
    jumpToLatest.current?.();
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
  const timeline = useMemo(
    () => buildJournal(messages, history.voiceNotes, history.storyRequests, world),
    [messages, history.voiceNotes, history.storyRequests, world],
  );
  const [anchor, setAnchor] = useState<string | null>(null);
  const page = journalWindow(timeline, anchor);
  const first = page.visible[0]?.id;
  const earlier = timeline[page.earlier]?.id ?? null;
  // Pin the opening window once so new lines extend it instead of pushing old ones out.
  useEffect(() => {
    if (anchor === null && first) setAnchor(first);
  }, [anchor, first]);
  const showEarlier = useCallback(() => setAnchor(earlier), [earlier]);
  const days = journalDays(page.visible);
  const [visibleDate, setVisibleDate] = useState<string | null>(null);
  const headerDate = visibleDate ?? days.at(-1)?.date;
  useEffect(() => {
    void router.preloadRoute({ to: "/dashboard" });
  }, [router]);
  function close() {
    try {
      if (!reduced) navigator.vibrate?.(12);
    } catch {
      /* Optional tactile feedback never blocks leaving. */
    }
    if (reduced) void navigate({ to: "/dashboard" });
    else setLeaving(true);
  }
  const lastUser = messages.filter((message) => message.role === "user").at(-1);
  const showThinking =
    status === "submitted" ||
    (status === "streaming" && !messageText(messages.at(-1) ?? { parts: [] }).trim());

  return (
    // The sheet moves with a CSS animation that leaves no transform behind: a resting
    // transform keeps the page in a resampled layer and softens text on phones.
    <main
      ref={screen}
      className={`parent-screen${leaving ? " is-leaving" : ""}`}
      onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget) void navigate({ to: "/dashboard" });
      }}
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
      <header className="parent-header">
        <h1 className="sr-only">История общения со Сферой</h1>
        <KnowledgeSheet world={world} />
        <time className="parent-header-date" dateTime={headerDate}>
          {headerDate ? dayLabel(headerDate) : "Сегодня"}
        </time>
        <div className="parent-header-right">
          <AccountSettingsSheet
            world={world}
            onCleared={() => {
              setMessages([]);
              setAnchor(null);
            }}
          />
          <Button
            variant="sphere"
            size="icon"
            className="parent-header-button"
            aria-label="Вернуться к Сфере"
            title="Вернуться к Сфере"
            onClick={close}
          >
            <X />
          </Button>
        </div>
      </header>
      <Conversation
        className="parent-conversation edge-fade"
        aria-label="Переписка со Сферой"
        initial="instant"
      >
        <EarlierEntries first={first} more={page.start > 0} onMore={showEarlier} />
        <JournalDate onDate={setVisibleDate} />
        <LatestInView jump={jumpToLatest} />
        <ConversationContent className="parent-transcript">
          {timeline.length === 0 && (
            <ConversationEmptyState className="parent-empty">
              <JournalSphere />
              <h2>Я рядом.</h2>
              <p>О чём поговорим?</p>
            </ConversationEmptyState>
          )}
          {days.map((day) => (
            <section key={day.key} className="journal-day" data-journal-date={day.date}>
              {day.entries.map((item) => (
                <Message
                  key={item.id}
                  from={item.author === "sphere" ? "assistant" : "user"}
                  className={`parent-message journal-${item.author} ${item.kind === "event" ? "journal-event" : ""} ${Date.parse(item.date) > opened ? "journal-fresh" : ""}`}
                  data-entry-kind={item.kind}
                  data-entry-id={item.id}
                >
                  <MessageContent className="parent-message-content">
                    {item.author !== "sphere" && (
                      <span className="parent-message-author">
                        {item.author === "child"
                          ? world.child.name.trim() || "Ребёнок"
                          : "Родитель"}
                      </span>
                    )}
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
                        <MemoryText text={item.text.trim()} terms={terms} />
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
              ))}
            </section>
          ))}
          {(showThinking || activeRequest) && (
            <Message from="assistant" className="parent-message journal-sphere">
              <MessageContent className="parent-message-content">
                <Shimmer className="parent-thinking">Думаю…</Shimmer>
              </MessageContent>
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
                    setShowCommands(false);
                    textarea.current?.focus();
                  }}
                  className="parent-command"
                >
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
            <div
              className="composer-field"
              style={{ "--command-indent": `${indent}px` } as React.CSSProperties}
            >
              {command && (
                <div ref={chip} className="composer-command" data-category={command.category}>
                  <span>{command.label}</span>
                  <Button
                    variant="ghost"
                    type="button"
                    size="icon"
                    aria-label="Убрать подсказку"
                    title="Убрать подсказку"
                    onClick={() => {
                      setCommand(null);
                      textarea.current?.focus();
                    }}
                  >
                    <X size={13} />
                  </Button>
                </div>
              )}
              <PromptInputTextarea
                ref={textarea}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onScroll={(event) => {
                  if (chip.current)
                    chip.current.style.transform = `translateY(${-event.currentTarget.scrollTop}px)`;
                }}
                onKeyDown={(event) => {
                  const field = event.currentTarget;
                  if (
                    command &&
                    event.key === "Backspace" &&
                    field.selectionStart === 0 &&
                    field.selectionEnd === 0
                  )
                    setCommand(null);
                }}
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
            </div>
            <AnimatePresence initial={false}>
              {(Boolean(draft.trim()) || busy) && (
                <motion.div
                  className="parent-submit-reveal"
                  initial={{ width: 0, opacity: 0, scale: 0.8 }}
                  animate={{ width: 43, opacity: 1, scale: 1 }}
                  exit={{ width: 0, opacity: 0, scale: 0.8 }}
                  transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}
                >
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
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </PromptInput>
        <p className="parent-composer-note">
          Важные события, новости ребенка и ваши пожелания уточняйте в чате
        </p>
      </footer>
    </main>
  );
}
