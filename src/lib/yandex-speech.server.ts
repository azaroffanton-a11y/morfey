import { z } from "zod";
import {
  sphereSpeechSpeed,
  sphereSpeechText,
  SPHERE_SPEECH_ROLE,
  type NarrationPosition,
  type SpeechBeat,
} from "./voice-delivery";
import type { SpokenWord } from "./spoken-words";
import { nameStressForms } from "./child-phonetics";
import { eveningLog } from "./evening-log.server";

// Credentials are resolved only in authenticated request execution, never at import time.
export const YANDEX_SPHERE_VOICE = "alexander";
export class SpeechKitError extends Error {
  constructor(
    public readonly outcome: "not_started" | "unknown",
    public readonly status?: number,
  ) {
    super(
      status === 401 || status === 403
        ? "Яндекс не разрешил озвучку. Родителю нужно проверить ключ и доступ SpeechKit."
        : status === 429
          ? "Яндекс временно ограничил озвучку. Попробуйте позже."
          : "Не удалось получить голос Яндекса. Повторная платная озвучка не запускается автоматически.",
    );
    this.name = "SpeechKitError";
  }
}

const frameSchema = z.object({
  result: z
    .object({
      audioChunk: z.object({ data: z.string() }).optional(),
      // Free word timings on the recording's clock; optional and never required for speech.
      wordTimings: z
        .array(
          z.object({
            word: z.string(),
            startMs: z.coerce.number(),
            lengthMs: z.coerce.number(),
          }),
        )
        .optional()
        .catch(undefined),
    })
    .optional(),
  error: z.unknown().optional(),
});

export function speechKitRequest(
  text: string,
  narration: boolean,
  position?: NarrationPosition,
  beats?: SpeechBeat[],
  childName?: string,
) {
  return {
    text: sphereSpeechText(
      text,
      narration,
      position,
      beats,
      childName ? nameStressForms(childName) : undefined,
    ),
    hints: [
      { voice: YANDEX_SPHERE_VOICE },
      { role: SPHERE_SPEECH_ROLE },
      { speed: sphereSpeechSpeed(narration, position) },
    ],
    outputAudioSpec: { containerAudio: { containerAudioType: "MP3" } },
    loudnessNormalizationType: "LUFS",
    // This is SpeechKit's documented long-text segmentation, not a retry or security bypass.
    unsafeMode: true,
  };
}

type SpeechOptions = {
  narration?: boolean;
  signal?: AbortSignal;
  position?: NarrationPosition;
  beats?: SpeechBeat[];
  // The listening child's profile name: its forms are stressed correctly in this request.
  childName?: string;
};

export async function synthesizeSphereSpeech(text: string, options: SpeechOptions = {}) {
  return (await synthesizeSphereSpeechTimed(text, options)).audio;
}

// A scene is voiced in seconds; past this the request is given up, never replayed.
export const SPEECH_LIMIT_MS = 60_000;

// One paid request returns the recording and, when the provider reports them, its word timings.
export async function synthesizeSphereSpeechTimed(
  text: string,
  options: SpeechOptions = {},
): Promise<{ audio: Blob; words: SpokenWord[] }> {
  const key = process.env["YANDEX_API_KEY"];
  const folder = process.env["YANDEX_FOLDER_ID"];
  if (!key || !folder) throw new SpeechKitError("not_started");
  // One scene or one conversational sentence; provider segmentation supports up to 5,000 characters.
  if (!text.trim() || text.length > 5000) throw new SpeechKitError("not_started");
  const body = speechKitRequest(
    text,
    options.narration === true,
    options.position,
    options.beats,
    options.childName,
  );
  // Covers the answer's body too: a synthesis that goes silent ends as an unknown outcome.
  const limit = AbortSignal.timeout(SPEECH_LIMIT_MS);
  const started = Date.now();
  const purpose = options.narration === true ? "narration" : "speech";
  // How long the voice took to answer and to arrive, whatever the outcome.
  const timing = (outcome: string, answeredMs?: number) =>
    eveningLog("speech", {
      purpose,
      outcome,
      characters: body.text.length,
      answeredMs,
      ms: Date.now() - started,
    });
  let response: Response;
  try {
    response = await fetch("https://tts.api.cloud.yandex.net/tts/v3/utteranceSynthesis", {
      method: "POST",
      headers: {
        Authorization: `Api-Key ${key}`,
        "x-folder-id": folder,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: options.signal ? AbortSignal.any([options.signal, limit]) : limit,
      redirect: "manual",
    });
  } catch {
    console.error("SpeechKit transport failure", { stage: "request" });
    timing(limit.aborted ? "timeout" : "no_answer");
    throw new SpeechKitError("unknown");
  }
  if (!response.ok) {
    // Never log provider text: it can reflect credentials or private input.
    console.error("SpeechKit rejected synthesis", { status: response.status });
    timing(`refused_${response.status}`);
    throw new SpeechKitError(response.status < 500 ? "not_started" : "unknown", response.status);
  }
  // Billing evidence: SpeechKit charges by the characters of the text it was sent.
  console.info(
    "Speech usage",
    JSON.stringify({
      purpose,
      characters: body.text.length,
    }),
  );
  const answeredMs = Date.now() - started;
  let stage = "response_body";
  try {
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    const words: SpokenWord[] = [];
    for (const line of (await response.text()).split(/\r?\n/u)) {
      if (!line.trim()) continue;
      stage = "response_frame";
      const frame = frameSchema.parse(JSON.parse(line));
      stage = "provider_frame";
      if (frame.error) throw new SpeechKitError("unknown");
      const encoded = frame.result?.audioChunk?.data;
      stage = "audio_decode";
      if (encoded) chunks.push(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)));
      for (const timing of frame.result?.wordTimings ?? [])
        if (Number.isFinite(timing.startMs) && Number.isFinite(timing.lengthMs))
          words.push([timing.word, timing.startMs, timing.startMs + timing.lengthMs]);
    }
    stage = "empty_audio";
    const audio = new Blob(chunks, { type: "audio/mpeg" });
    if (!audio.size) throw new SpeechKitError("unknown");
    timing("ready", answeredMs);
    return { audio, words };
  } catch {
    console.error("SpeechKit response failure", { stage, status: response.status });
    timing(limit.aborted ? "timeout" : `broken_${stage}`, answeredMs);
    throw new SpeechKitError("unknown");
  }
}

export async function speechBase64(audio: Blob) {
  const bytes = new Uint8Array(await audio.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
