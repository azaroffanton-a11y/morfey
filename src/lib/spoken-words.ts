import { z } from "zod";

// Word timings reported by the speech provider inside the same synthesis request:
// [word, start ms, end ms] on the recording's own clock. Browser-safe.
export type SpokenWord = [word: string, startMs: number, endMs: number];
export const spokenWordsSchema = z
  .array(z.tuple([z.string(), z.number().nonnegative(), z.number().nonnegative()]))
  .max(4000);

export function speechTokens(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? [];
}
const plain = (word: string) =>
  word
    .toLowerCase()
    .replace(/ё/gu, "е")
    .replace(/[^\p{L}\p{N}]/gu, "");

// The provider speaks TTS-directed text (stress marks, expanded numbers), so counts can
// differ slightly from the prose: start from the proportional position and snap to the
// same word nearby. Without a match the proportional position is still phrase-accurate.
export function spokenIndex(words: SpokenWord[], token: string, index: number, total: number) {
  if (!words.length) return -1;
  const guess = Math.min(
    words.length - 1,
    Math.max(0, Math.round(total > 1 ? (index * (words.length - 1)) / (total - 1) : 0)),
  );
  const target = plain(token);
  for (let distance = 0; distance <= 10; distance++)
    for (const at of distance ? [guess - distance, guess + distance] : [guess])
      if (plain(words[at]?.[0] ?? "") === target) return at;
  return guess;
}

// Older recordings open with the story title; newer ones start with the prose itself.
export function spokenStartsWith(words: SpokenWord[], text: string) {
  const tokens = speechTokens(text).slice(0, 3);
  return tokens.length > 0 && tokens.every((token, at) => plain(words[at]?.[0] ?? "") === plain(token));
}

// Real silences between words, in seconds, for letting the music breathe.
export function speechGaps(words: SpokenWord[], lead = 0, minimum = 0.7) {
  const gaps: { from: number; to: number }[] = [];
  for (let i = 1; i < words.length; i++) {
    const from = (words[i - 1]?.[2] ?? 0) / 1000 - lead;
    const to = (words[i]?.[1] ?? 0) / 1000 - lead;
    if (to - from >= minimum) gaps.push({ from, to });
  }
  return gaps;
}

// Timings ride inside the recording as a standard ID3v2 private frame, so one file holds
// both, players skip it as ordinary metadata and no second upload or request is needed.
const OWNER = "sphere.words";
const ascii = (text: string) => Uint8Array.from(text, (char) => char.charCodeAt(0));

function tagLength(bytes: Uint8Array) {
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return 0;
  const size =
    (((bytes[6] ?? 0) & 0x7f) << 21) |
    (((bytes[7] ?? 0) & 0x7f) << 14) |
    (((bytes[8] ?? 0) & 0x7f) << 7) |
    ((bytes[9] ?? 0) & 0x7f);
  return Math.min(bytes.length, 10 + size);
}

export function withSpokenWords(audio: Uint8Array, words: SpokenWord[]): Uint8Array<ArrayBuffer> {
  const body = audio.subarray(tagLength(audio)); // One tag only: replace the encoder's own.
  const payload = new TextEncoder().encode(JSON.stringify(words));
  const content = payload.length + OWNER.length + 1;
  const size = content + 10;
  const tag = new Uint8Array(10 + size);
  tag.set(ascii("ID3"), 0);
  tag[3] = 3; // ID3v2.3
  tag.set([(size >> 21) & 0x7f, (size >> 14) & 0x7f, (size >> 7) & 0x7f, size & 0x7f], 6);
  tag.set(ascii("PRIV"), 10);
  new DataView(tag.buffer).setUint32(14, content);
  tag.set(ascii(OWNER), 20);
  tag.set(payload, 20 + OWNER.length + 1);
  const out = new Uint8Array(tag.length + body.length);
  out.set(tag, 0);
  out.set(body, tag.length);
  return out;
}

export function readSpokenWords(recording: ArrayBuffer): SpokenWord[] {
  try {
    const bytes = new Uint8Array(recording);
    const end = tagLength(bytes);
    if (!end || bytes[3] !== 3) return [];
    const view = new DataView(recording);
    let at = 10;
    while (at + 10 <= end) {
      const id = String.fromCharCode(...bytes.subarray(at, at + 4));
      const size = view.getUint32(at + 4);
      if (!size || at + 10 + size > end) break;
      const start = at + 10;
      if (
        id === "PRIV" &&
        String.fromCharCode(...bytes.subarray(start, start + OWNER.length)) === OWNER
      ) {
        const json = new TextDecoder().decode(
          bytes.subarray(start + OWNER.length + 1, start + size),
        );
        return spokenWordsSchema.parse(JSON.parse(json));
      }
      at = start + size;
    }
  } catch {
    // Timings are optional; effects fall back to phrase-level placement.
  }
  return [];
}
