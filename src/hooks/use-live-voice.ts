import { useCallback, useEffect, useRef, useState } from "react";
import {
  GREETING_GUARD_MS,
  LiveSpeechPlayer,
  MIC_REOPEN_MS,
  microphoneOpen,
} from "@/lib/live-speech-player";
import { acquireAudio, beginAudioCapture, type AudioLease } from "@/lib/shared-audio";
import { callerQuiet } from "@/lib/child-conversation";

export type LiveEvent = {
  type: string;
  reason?: string;
  error?: { message?: string };
  usage?: { seconds?: number };
  finalized?: boolean;
  transport?: { type?: string; sdp?: string };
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
    if (!mounted.current || controller.current) return;
    const audio = audioRef.current;
    if (!audio) {
      setCall((previous) => ({ ...previous, error: "Звук ещё не готов. Попробуйте ещё раз." }));
      return;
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
      audio,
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
  const setMuted = useCallback((muted: boolean) => {
    if (controller.current?.setMuted(muted)) setCall((previous) => ({ ...previous, muted }));
  }, []);
  const resumePlayback = useCallback(() => {
    void controller.current?.resumePlayback();
  }, []);

  return { ...call, audioRef, level, phase, start, stop, setMuted, resumePlayback };
}

type LiveOptions = {
  url: string;
  audio: HTMLAudioElement;
  onEvent: (event: LiveEvent) => void;
  startData: () => Promise<{ token: string }>;
};

function createLiveVoice(options: LiveOptions) {
  let state: "idle" | "starting" | "active" | "stopping" | "closed" = "idle";
  let socket: WebSocket | undefined;
  let peer: RTCPeerConnection | undefined;
  let channel: RTCDataChannel | undefined;
  let microphone: MediaStream | undefined;
  let playback: MediaStream | undefined;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let cancelGathering: (() => void) | undefined;
  let lastAck = 0;
  let lastHeartbeat = 0;
  let answerReceived = false;
  let finalized = false;
  let muted = false;
  let preparingStory = false;
  let analysis: AudioContext | undefined;
  let analysisLease: AudioLease | undefined;
  let micSource: MediaStreamAudioSourceNode | undefined;
  let releaseCapture: (() => void) | undefined;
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
  let heardInput = false;
  let heardOutput = false;
  const samples = new Uint8Array(256);
  function amplitude(analyser?: AnalyserNode) {
    if (!analyser) return 0;
    analyser.getByteTimeDomainData(samples);
    return Math.sqrt(
      samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length,
    );
  }
  function measure() {
    if (state === "stopping" || state === "closed") return;
    const input = muted || !micOpen ? 0 : amplitude(micAnalyser);
    const output = speech.amplitude(samples);
    let phase: "speaking" | "listening" | "thinking" = "listening";
    if (output > 0.006) {
      lastSpeech = performance.now();
      heardOutput = true;
      heardInput = false;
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
    if (open !== micOpen) {
      micOpen = open;
      microphone?.getAudioTracks().forEach((track) => {
        track.enabled = open;
      });
    }
    if (speech.speaking || (now - lastSpeech < MIC_REOPEN_MS && heardOutput)) phase = "speaking";
    else if (preparingStory || speech.busy || (!open && !muted)) phase = "thinking";
    else if (input > 0.018) {
      heardInput = true;
      heardOutput = false;
    } else if (heardInput) phase = "thinking";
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

  function stopAudio() {
    speech.close();
    cancelAnimationFrame(animation);
    micSource?.disconnect();
    micAnalyser?.disconnect();
    analysisLease?.release();
    analysisLease = undefined;
    microphone?.getTracks().forEach((track) => track.stop());
    // Release the negotiated receive/call route now, not after the 15-second final drain.
    // The control socket remains open to receive final usage; no new media is sent.
    channel?.close();
    peer?.close();
    if (playback && options.audio.srcObject === playback) {
      options.audio.pause();
      options.audio.srcObject = null;
    }
    playback?.getTracks().forEach((track) => track.stop());
    releaseCapture?.();
    releaseCapture = undefined;
  }

  function release() {
    if (state === "closed") return;
    state = "closed";
    clearInterval(heartbeat);
    clearTimeout(deadline);
    clearTimeout(greetingLimit);
    cancelGathering?.();
    window.removeEventListener("pagehide", stop);
    stopAudio();
    channel?.close();
    peer?.close();
    socket?.close();
    options.onEvent({ type: "app.closed", finalized });
  }

  function stop() {
    if (state === "stopping" || state === "closed") return;
    state = "stopping";
    try {
      send({ type: "session.close" });
    } catch {
      return release();
    }
    stopAudio();
    cancelGathering?.();
    clearInterval(heartbeat);
    clearTimeout(deadline);
    deadline = setTimeout(release, 15_000);
    options.onEvent({ type: "app.stopping" });
    if (!socket || socket.readyState !== WebSocket.OPEN) release();
  }

  function setMuted(value: boolean) {
    if (state !== "starting" && state !== "active") return false;
    muted = value;
    micOpen = !muted && !preparingStory && !awaitingGreeting && !speech.busy;
    microphone?.getAudioTracks().forEach((track) => {
      track.enabled = micOpen;
    });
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
    options.onEvent({ type: "app.error", error: { message } });
    stop();
  }

  function reportUnexpectedClosure(reason?: string) {
    if (state === "stopping" || state === "closed") return;
    const messages: Record<string, string> = {
      startup_timeout: "Сфера не успела подключиться. Коснитесь её ещё раз.",
      initial_heartbeat_timeout: "Звук не подключился. Коснитесь Сферы ещё раз.",
      heartbeat_timeout: "Связь прервалась. Коснитесь Сферы ещё раз.",
      gateway_shutdown: "Голосовой сервис перезапустился. Коснитесь Сферы ещё раз.",
      inactivity_timeout: "Сфера уснула после долгой тишины.",
      duration_limit: "Разговор завершён. Можно начать новый касанием Сферы.",
    };
    options.onEvent({
      type: "app.error",
      error: { message: messages[reason ?? ""] ?? "Разговор прервался. Коснитесь Сферы ещё раз." },
    });
  }

  function mediaReady() {
    return peer?.connectionState === "connected" && channel?.readyState === "open";
  }

  function pulse() {
    if (state !== "active") return;
    if (Date.now() - lastAck >= 5000) return fail("Связь со Сферой потеряна.");
    if (Date.now() - lastHeartbeat >= 5000) return fail("Звук прервался.");
    if (!mediaReady()) return;
    try {
      send({ type: "gateway.heartbeat" });
      lastHeartbeat = Date.now();
    } catch {
      fail("Не удалось продолжить разговор.");
    }
  }

  function activate() {
    if (!answerReceived || !mediaReady()) return;
    if (starting()) {
      state = "active";
      clearTimeout(deadline);
      lastAck = Date.now();
      lastHeartbeat = Date.now();
      heartbeat = setInterval(pulse, 1000);
      pulse();
      if (state !== "active") return;
      send({ type: "app.ready" });
      greetingLimit = setTimeout(() => {
        awaitingGreeting = false;
      }, GREETING_GUARD_MS);
      options.onEvent({ type: "app.connected" });
    } else pulse();
  }

  async function applyAnswer(event: LiveEvent) {
    if (!starting() || !peer) return;
    if (answerReceived || event.transport?.type !== "webrtc" || !event.transport.sdp) {
      throw new Error("Invalid voice session answer");
    }
    answerReceived = true;
    clearTimeout(deadline);
    deadline = setTimeout(() => fail("Звук не подключился. Коснитесь Сферы ещё раз."), 12_000);
    await peer.setRemoteDescription({ type: "answer", sdp: event.transport.sdp });
    activate();
  }

  async function gatherCandidates(connection: RTCPeerConnection) {
    if (connection.iceGatheringState === "complete") return;
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => finish(new Error("Voice network setup timed out")), 10_000);
      function finish(error?: Error) {
        clearTimeout(timeout);
        connection.removeEventListener("icegatheringstatechange", changed);
        cancelGathering = undefined;
        if (error) reject(error);
        else resolve();
      }
      function changed() {
        if (connection.iceGatheringState === "complete") finish();
      }
      cancelGathering = () => finish(new Error("Call ended"));
      connection.addEventListener("icegatheringstatechange", changed);
      changed();
    });
  }

  async function start() {
    if (state !== "idle") return;
    state = "starting";
    window.addEventListener("pagehide", stop);
    try {
      speech.unlock();
      // Authenticate before creating a paid session; microphone and browser setup
      // still start inside this explicit user action.
      const credentials = options.startData().then(
        (value) => ({ value }),
        () => ({ value: null }),
      );
      try {
        analysisLease = acquireAudio();
        analysis = analysisLease.context;
        void analysis.resume().catch(() => {});
      } catch {
        /* Voice still works without visual analysis. */
      }
      releaseCapture = beginAudioCapture();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      microphone = stream;
      if (!starting()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (analysis && analysis.state !== "closed") {
        micAnalyser = analysis.createAnalyser();
        micAnalyser.fftSize = 256;
        micSource = analysis.createMediaStreamSource(stream);
        micSource.connect(micAnalyser);
      }
      // Capture gating must work even when optional visual/audio analysis is unavailable.
      animation = requestAnimationFrame(measure);
      const connection = new RTCPeerConnection();
      peer = connection;
      for (const track of stream.getAudioTracks()) {
        track.enabled = micOpen;
        track.addEventListener("ended", stop);
        connection.addTrack(track, stream);
      }
      connection.addEventListener("track", ({ track }) => {
        if (state === "stopping" || state === "closed") return;
        playback = new MediaStream([track]);
        // Never attach the provider voice to an audible element: only Yandex is heard.
      });
      connection.addEventListener("connectionstatechange", () => {
        if (connection.connectionState === "failed")
          fail("Звук прервался. Коснитесь Сферы ещё раз.");
        else if (connection.connectionState === "closed") fail("Звук отключён.");
        else activate();
      });
      channel = connection.createDataChannel("oai-events");
      channel.addEventListener("open", activate);
      channel.addEventListener("message", ({ data }) => {
        try {
          const event: LiveEvent = JSON.parse(data);
          if (event.type === "session.started") {
            activate();
          }
        } catch {
          fail("Не удалось продолжить разговор.");
        }
      });
      channel.addEventListener("error", () => fail("Не удалось подключить звук."));
      channel.addEventListener("close", stop);
      await connection.setLocalDescription(await connection.createOffer());
      if (!starting()) return;
      await gatherCandidates(connection);
      if (!starting()) return;
      const sdp = connection.localDescription?.sdp;
      if (!sdp) throw new Error("Missing voice session offer");
      const result = await credentials;
      if (!result.value) throw new Error("Account unavailable");
      const authentication = result.value;
      if (!starting()) return;
      socket = new WebSocket(options.url);
      deadline = setTimeout(() => fail("Сфера не смогла подключиться."), 50_000);
      socket.onopen = () => {
        if (!starting()) return release();
        send({ type: "app.start", sdp, ...authentication });
      };
      socket.onmessage = ({ data }) => {
        try {
          const event: LiveEvent = JSON.parse(data);
          if (event.type === "app.story.preparing" || event.type === "app.story.requested") {
            preparingStory = true;
            micOpen = false;
            microphone?.getAudioTracks().forEach((track) => {
              track.enabled = false;
            });
          } else if (event.type === "app.story.preparing.cancelled") {
            preparingStory = false;
            // The regular speech/tail gate decides when listening resumes.
          }
          if (event.type.startsWith("app.speech.")) speech.receive(event);
          if (event.type === "app.speech.pending" || event.type === "app.greeting.error")
            awaitingGreeting = false;
          if (event.type === "gateway.session.created") {
            void applyAnswer(event).catch(() => fail("Не удалось подключить голос."));
          } else if (event.type === "session.started") {
            activate();
          } else if (event.type === "gateway.heartbeat.ack") {
            lastAck = Date.now();
          } else if (event.type === "session.closed") {
            finalized =
              typeof event.usage?.seconds === "number" &&
              Number.isFinite(event.usage.seconds) &&
              event.usage.seconds >= 0;
            reportUnexpectedClosure(event.reason);
            options.onEvent(event);
            return release();
          } else if (
            event.type === "gateway.session.closing" ||
            event.type === "gateway.error" ||
            event.type === "app.error"
          ) {
            if (event.type === "gateway.session.closing") reportUnexpectedClosure(event.reason);
            options.onEvent(event);
            return stop();
          }
          options.onEvent(event);
        } catch {
          fail("Не удалось продолжить разговор.");
        }
      };
      socket.onerror = () => fail("Не удалось связаться со Сферой.");
      socket.onclose = () => {
        if (state !== "stopping" && state !== "closed") {
          options.onEvent({ type: "app.error", error: { message: "Связь со Сферой прервалась." } });
        }
        release();
      };
    } catch (error) {
      fail(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Микрофон недоступен. Разрешите его в настройках браузера и коснитесь Сферы снова."
          : "Не удалось подключить разговор. Проверьте микрофон и связь, затем коснитесь Сферы ещё раз.",
      );
    }
  }

  return { start, stop, setMuted, resumePlayback };
}
