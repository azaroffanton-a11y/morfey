import { useCallback, useEffect, useRef, useState } from "react";
import {
  GREETING_GUARD_MS,
  LiveSpeechPlayer,
  MIC_REOPEN_MS,
  microphoneOpen,
} from "@/lib/live-speech-player";
import { acquireAudio, beginAudioCapture, type AudioLease } from "@/lib/shared-audio";
import { callerQuiet } from "@/lib/child-conversation";
import { captureCaller } from "@/lib/mic-capture";

export type LiveEvent = {
  type: string;
  reason?: string;
  error?: { message?: string };
  usage?: { seconds?: number };
  finalized?: boolean;
  [key: string]: unknown;
};

type LiveState = {
  status: "idle" | "connecting" | "connected" | "stopping" | "closed";
  error: string | null;
  hasConnected: boolean;
  finalized: boolean | null;
  muted: boolean;
  playbackBlocked: boolean;
};

const initialState: LiveState = {
  status: "idle",
  error: null,
  hasConnected: false,
  finalized: null,
  muted: false,
  playbackBlocked: false,
};

export function useLiveVoice(
  options: {
    url?: string;
    onEvent?: (event: LiveEvent) => void | Promise<void>;
    startData?: () => Promise<{ token: string }>;
  } = {},
) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const level = useRef(0);
  const [phase, setPhase] = useState<"listening" | "thinking" | "speaking">("thinking");
  const controller = useRef<ReturnType<typeof createLiveVoice> | null>(null);
  const mounted = useRef(false);
  const latest = useRef(options);
  const [call, setCall] = useState(initialState);

  useEffect(() => {
    latest.current = options;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const voice = controller.current;
      controller.current = null;
      voice?.stop();
    };
  }, []);

  const start = useCallback(() => {
    if (!mounted.current) return;
    const previous = controller.current;
    if (previous) {
      // A call still saying goodbye is let go, so the evening can continue at once.
      if (!previous.ending()) return;
      controller.current = null;
      previous.abandon();
    }
    let endpoint: URL;
    try {
      endpoint = new URL(latest.current.url ?? "/api/live", window.location.href);
      if (endpoint.protocol === "https:") endpoint.protocol = "wss:";
      if (endpoint.protocol === "http:") endpoint.protocol = "ws:";
    } catch {
      setCall((previous) => ({ ...previous, error: "Не удалось открыть голосовую связь." }));
      return;
    }
    const voice = createLiveVoice({
      url: endpoint.href,
      startData: () =>
        latest.current.startData?.() ??
        Promise.reject(new Error("Войдите в аккаунт через замочек.")),
      onEvent(event) {
        if (!mounted.current || controller.current !== voice) return;
        if (event.type === "app.audio.level") {
          level.current = typeof event["level"] === "number" ? event["level"] : 0;
          const next = event["phase"];
          if (next === "speaking" || next === "listening" || next === "thinking") setPhase(next);
          return;
        }
        if (event.type === "app.connected") {
          // The Sphere speaks first: it is preparing its greeting, not listening.
          setPhase("thinking");
          setCall((previous) => ({ ...previous, status: "connected", hasConnected: true }));
        } else if (event.type === "app.stopping") {
          setCall((previous) => ({ ...previous, status: "stopping", playbackBlocked: false }));
        } else if (event.type === "app.closed") {
          controller.current = null;
          level.current = 0;
          setCall((previous) => ({
            ...previous,
            status: "closed",
            muted: false,
            playbackBlocked: false,
            finalized: event.finalized === true,
          }));
        } else if (event.type === "app.playback.blocked" || event.type === "app.playback.resumed") {
          setCall((previous) => ({
            ...previous,
            playbackBlocked: event.type === "app.playback.blocked",
          }));
        } else if (["app.error", "gateway.error", "error"].includes(event.type)) {
          setCall((previous) => ({
            ...previous,
            error: event.error?.message ?? "Не удалось получить голосовой ответ.",
          }));
        }
        try {
          void Promise.resolve(latest.current.onEvent?.(event)).catch(() => {
            console.error("Live UI event handler failed");
          });
        } catch {
          console.error("Live UI event handler failed");
        }
      },
    });
    controller.current = voice;
    level.current = 0;
    setPhase("thinking");
    setCall({ ...initialState, status: "connecting" });
    void voice.start();
  }, []);

  const stop = useCallback(() => {
    controller.current?.stop();
  }, []);
  // Ends the call as an interruption: the relay keeps the talk open to be continued.
  const pause = useCallback(() => {
    controller.current?.interrupt();
  }, []);
  const setMuted = useCallback((muted: boolean) => {
    if (controller.current?.setMuted(muted)) setCall((previous) => ({ ...previous, muted }));
  }, []);
  const resumePlayback = useCallback(() => {
    void controller.current?.resumePlayback();
  }, []);

  return { ...call, audioRef, level, phase, start, stop, pause, setMuted, resumePlayback };
}

type LiveOptions = {
  url: string;
  onEvent: (event: LiveEvent) => void;
  startData: () => Promise<{ token: string }>;
};

function createLiveVoice(options: LiveOptions) {
  let state: "idle" | "starting" | "active" | "stopping" | "closed" = "idle";
  let socket: WebSocket | undefined;
  let microphone: MediaStream | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let lastAck = 0;
  let finalized = false;
  // The call ended without the caller asking: a phone call, a hidden page, a lost link.
  let interrupted = false;
  let muteTimer: ReturnType<typeof setTimeout> | undefined;
  let muted = false;
  let preparingStory = false;
  let analysis: AudioContext | undefined;
  let analysisLease: AudioLease | undefined;
  let micSource: MediaStreamAudioSourceNode | undefined;
  let releaseCapture: (() => void) | undefined;
  let stopCapture: (() => void) | undefined;
  let micAnalyser: AnalyserNode | undefined;
  const speech = new LiveSpeechPlayer((event) => options.onEvent(event));
  let animation = 0;
  let lastSpeech = 0;
  let lastBusy = -Infinity;
  let guardStart = 0;
  let micOpen = false;
  let quietSince = 0;
  let quietReported = false;
  // Until the greeting is on its way the microphone stays closed, so room noise is not
  // taken for the caller's turn; bounded, so a lost greeting never leaves the child unheard.
  let awaitingGreeting = true;
  let greetingLimit: ReturnType<typeof setTimeout> | undefined;
  let heardOutput = false;
  const samples = new Uint8Array(256);
  function amplitude(analyser?: AnalyserNode) {
    if (!analyser) return 0;
    analyser.getByteTimeDomainData(samples);
    return Math.sqrt(
      samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length,
    );
  }
  function setMicOpen(open: boolean) {
    micOpen = open;
    microphone?.getAudioTracks().forEach((track) => {
      track.enabled = open;
    });
  }
  function measure() {
    if (state === "stopping" || state === "closed") return;
    const input = muted || !micOpen ? 0 : amplitude(micAnalyser);
    const output = speech.amplitude(samples);
    let phase: "speaking" | "listening" | "thinking" = "listening";
    if (output > 0.006) {
      lastSpeech = performance.now();
      heardOutput = true;
    }
    const now = performance.now();
    const speechBusy = speech.busy || speech.speaking || awaitingGreeting;
    if (speechBusy) {
      lastBusy = now;
      guardStart ||= now;
    }
    const open = microphoneOpen({
      muted,
      preparingStory,
      handedOver: speech.handedOver,
      speechBusy,
      sinceSpeechMs: now - lastBusy,
      guardedMs: guardStart ? now - guardStart : 0,
    });
    if (open) guardStart = 0;
    // Real silence at the open microphone after the Sphere finished: reported once per
    // stretch, so the relay can let the Sphere carry on instead of waiting in silence.
    if (!open || input > 0.018) {
      quietSince = 0;
      if (!open) quietReported = false;
    } else quietSince ||= now;
    if (
      state === "active" &&
      callerQuiet({ open, quietMs: quietSince ? now - quietSince : 0, reported: quietReported })
    ) {
      quietReported = true;
      send({ type: "app.caller.quiet" });
    }
    if (open !== micOpen) setMicOpen(open);
    if (speech.speaking || (now - lastSpeech < MIC_REOPEN_MS && heardOutput)) phase = "speaking";
    else if (preparingStory || speech.busy || (!open && !muted)) phase = "thinking";
    // An open microphone is listening, even after a noise peak. Only the speech/story
    // lifecycle above can show thinking; amplitude cannot prove a pending reply.
    options.onEvent({
      type: "app.audio.level",
      level: Math.min(1, Math.max(input, output) * 5),
      phase,
    });
    animation = requestAnimationFrame(measure);
  }

  function starting() {
    return state === "starting";
  }

  function send(event: object) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event));
  }

  // Caller audio flows for the whole talk, as one unbroken stream: recognition closes a
  // phrase on the silence that follows it. While the microphone is closed its track is
  // disabled, so that silence is all the relay receives.
  function sendCallerAudio(frame: ArrayBuffer) {
    if (state !== "active" || preparingStory) return;
    if (socket?.readyState === WebSocket.OPEN) socket.send(frame);
  }

  function stopAudio() {
    speech.close();
    cancelAnimationFrame(animation);
    stopCapture?.();
    stopCapture = undefined;
    micSource?.disconnect();
    micAnalyser?.disconnect();
    analysisLease?.release();
    analysisLease = undefined;
    microphone?.getTracks().forEach((track) => track.stop());
    releaseCapture?.();
    releaseCapture = undefined;
  }

  function release() {
    if (state === "closed") return;
    if (state === "active") interrupted = true;
    state = "closed";
    clearInterval(heartbeat);
    clearTimeout(deadline);
    clearTimeout(greetingLimit);
    clearTimeout(muteTimer);
    window.removeEventListener("pagehide", interrupt);
    stopAudio();
    socket?.close();
    options.onEvent({ type: "app.closed", finalized, interrupted });
  }

  function stop() {
    if (state === "stopping" || state === "closed") return;
    state = "stopping";
    clearTimeout(muteTimer);
    try {
      send({ type: interrupted ? "session.pause" : "session.close" });
    } catch {
      return release();
    }
    stopAudio();
    clearInterval(heartbeat);
    clearTimeout(deadline);
    // The relay answers with the saved call; bounded, so the screen never hangs on it.
    deadline = setTimeout(release, 15_000);
    options.onEvent({ type: "app.stopping" });
    if (!socket || socket.readyState !== WebSocket.OPEN) release();
  }

  function interrupt() {
    if (state === "active") interrupted = true;
    stop();
  }

  function setMuted(value: boolean) {
    if (state !== "starting" && state !== "active") return false;
    muted = value;
    setMicOpen(!muted && !preparingStory && !awaitingGreeting && !speech.busy);
    return true;
  }

  async function resumePlayback() {
    if (state !== "starting" && state !== "active") return;
    try {
      await speech.resume();
      if (state === "starting" || state === "active")
        options.onEvent({ type: "app.playback.resumed" });
    } catch {
      if (state === "starting" || state === "active")
        options.onEvent({ type: "app.playback.blocked" });
    }
  }

  function fail(message: string) {
    if (state === "stopping" || state === "closed") return;
    if (state === "active") interrupted = true;
    options.onEvent({ type: "app.error", error: { message } });
    stop();
  }

  function pulse() {
    if (state !== "active") return;
    if (Date.now() - lastAck >= 5000) return fail("Связь с Морфеем потеряна.");
    try {
      send({ type: "gateway.heartbeat" });
    } catch {
      fail("Не удалось продолжить разговор.");
    }
  }

  // The relay has the live voice ready and the microphone is open: the call is on and
  // the Sphere may greet.
  let relayReady = false;
  let microphoneReady = false;
  function activate() {
    if (!starting() || !relayReady || !microphoneReady) return;
    state = "active";
    clearTimeout(deadline);
    lastAck = Date.now();
    heartbeat = setInterval(pulse, 1000);
    send({ type: "app.ready" });
    greetingLimit = setTimeout(() => {
      awaitingGreeting = false;
    }, GREETING_GUARD_MS);
    options.onEvent({ type: "app.connected" });
  }

  async function start() {
    if (state !== "idle") return;
    state = "starting";
    window.addEventListener("pagehide", interrupt);
    try {
      speech.unlock();
      // Authenticate before creating a paid session; microphone and browser setup
      // still start inside this explicit user action.
      const credentials = options.startData().then(
        (value) => ({ value }),
        () => ({ value: null }),
      );
      analysisLease = acquireAudio();
      analysis = analysisLease.context;
      void analysis.resume().catch(() => {});
      releaseCapture = beginAudioCapture();
      const result = await credentials;
      if (!result.value) throw new Error("Account unavailable");
      const authentication = result.value;
      if (!starting()) return;
      socket = new WebSocket(options.url);
      socket.binaryType = "arraybuffer";
      deadline = setTimeout(() => fail("Морфей не смог подключиться."), 50_000);
      socket.onopen = () => {
        if (!starting()) return release();
        send({ type: "app.start", ...authentication, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      };
      socket.onmessage = ({ data }) => {
        // A message this page cannot read is ignored; only a failure handling one ends the talk.
        if (typeof data !== "string") return;
        let event: LiveEvent;
        try {
          event = JSON.parse(data);
        } catch {
          return;
        }
        if (typeof event !== "object" || event === null || typeof event.type !== "string") return;
        try {
          if (event.type === "app.story.preparing" || event.type === "app.story.requested") {
            preparingStory = true;
            setMicOpen(false);
          } else if (event.type === "app.story.preparing.cancelled") {
            preparingStory = false;
            // The regular speech/tail gate decides when listening resumes.
          }
          if (event.type.startsWith("app.speech.")) speech.receive(event);
          if (event.type === "app.speech.pending" || event.type === "app.greeting.error")
            awaitingGreeting = false;
          if (event.type === "app.session.ready") {
            relayReady = true;
            activate();
          } else if (event.type === "gateway.heartbeat.ack") {
            lastAck = Date.now();
          } else if (event.type === "session.closed") {
            finalized =
              typeof event.usage?.seconds === "number" &&
              Number.isFinite(event.usage.seconds) &&
              event.usage.seconds >= 0;
            options.onEvent(event);
            return release();
          } else if (event.type === "app.error") {
            if (state === "active") interrupted = true;
            options.onEvent(event);
            return stop();
          }
          options.onEvent(event);
        } catch {
          fail("Не удалось продолжить разговор.");
        }
      };
      socket.onerror = () => fail("Не удалось связаться с Морфеем.");
      socket.onclose = () => {
        if (state !== "stopping" && state !== "closed") {
          options.onEvent({ type: "app.error", error: { message: "Связь с Морфеем прервалась." } });
        }
        release();
      };
      // The relay prepares the talk while the microphone is being opened.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      microphone = stream;
      if (!starting()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      for (const track of stream.getAudioTracks()) {
        track.enabled = micOpen;
        track.addEventListener("ended", interrupt);
        // A phone call takes the microphone away; a brief blip is not one.
        track.addEventListener("mute", () => {
          clearTimeout(muteTimer);
          muteTimer = setTimeout(() => {
            if (track.muted) interrupt();
          }, 1_500);
        });
        track.addEventListener("unmute", () => clearTimeout(muteTimer));
      }
      micAnalyser = analysis.createAnalyser();
      micAnalyser.fftSize = 256;
      micSource = analysis.createMediaStreamSource(stream);
      micSource.connect(micAnalyser);
      const ending = await captureCaller(analysis, micSource, sendCallerAudio);
      if (!starting()) return ending();
      stopCapture = ending;
      animation = requestAnimationFrame(measure);
      microphoneReady = true;
      activate();
    } catch (error) {
      fail(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Микрофон недоступен. Разрешите его в настройках браузера и коснитесь Морфея снова."
          : "Не удалось подключить разговор. Проверьте микрофон и связь, затем коснитесь Морфея ещё раз.",
      );
    }
  }

  return {
    start,
    stop,
    interrupt,
    setMuted,
    resumePlayback,
    ending: () => state === "stopping",
    abandon: release,
  };
}
