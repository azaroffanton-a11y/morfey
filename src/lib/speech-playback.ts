// Equal active-speech energy for short replies and long scenes, without changing
// paid recordings or flattening phrase dynamics. Shared by both decoded players.
export const SPEECH_RMS_TARGET = 0.19;
export const SPEECH_PEAK_LIMIT = 0.95;

function measureSpeech(buffer: AudioBuffer) {
  let peak = 0;
  let energy = 0;
  let active = 0;
  const block = Math.max(1, Math.round(buffer.sampleRate * 0.05));
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let offset = 0; offset < samples.length; offset += block) {
      const end = Math.min(samples.length, offset + block);
      let sum = 0;
      for (let i = offset; i < end; i++) {
        const value = samples[i] ?? 0;
        peak = Math.max(peak, Math.abs(value));
        sum += value * value;
      }
      // Ignore silence so expressive scene pauses do not bias normalization.
      if (sum / (end - offset) > 0.0001) {
        energy += sum;
        active += end - offset;
      }
    }
  }
  return { peak, energy, active };
}

function scale(buffer: AudioBuffer, gain: number) {
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] ?? 0) * gain;
  }
}

export function normalizeSpeechBuffer(buffer: AudioBuffer): number {
  if (!buffer.numberOfChannels || !buffer.length) return 1;
  const { peak, energy, active } = measureSpeech(buffer);
  if (!active || !peak) return 1;
  const gain = Math.min(
    8,
    SPEECH_RMS_TARGET / Math.sqrt(energy / active),
    SPEECH_PEAK_LIMIT / peak,
  );
  scale(buffer, gain);
  return gain;
}

// Each side of a separately synthesized reply piece, so a splice never clicks.
export const SPEECH_EDGE_FADE_SECONDS = 0.006;

// One level for a whole conversation. A reply arrives as separately synthesized pieces;
// levelling each on its own few syllables made neighbouring phrases jump in loudness.
// The gain follows all active speech heard so far, so it settles and then barely moves.
export class SpeechLeveler {
  private energy = 0;
  private active = 0;
  // `edges: false` for pieces cut from one continuous recording: they join sample to
  // sample, and a fade at each cut would be heard as a flutter.
  apply(buffer: AudioBuffer, edges = true): number {
    if (!buffer.numberOfChannels || !buffer.length) return 1;
    const { peak, energy, active } = measureSpeech(buffer);
    if (!active || !peak) return 1;
    this.energy += energy;
    this.active += active;
    const gain = Math.min(
      8,
      SPEECH_RMS_TARGET / Math.sqrt(this.energy / this.active),
      SPEECH_PEAK_LIMIT / peak,
    );
    scale(buffer, gain);
    if (!edges) return gain;
    const fade = Math.min(
      Math.round(buffer.sampleRate * SPEECH_EDGE_FADE_SECONDS),
      Math.floor(buffer.length / 2),
    );
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let i = 0; i < fade; i++) {
        const level = i / fade;
        samples[i] = (samples[i] ?? 0) * level;
        const tail = samples.length - 1 - i;
        samples[tail] = (samples[tail] ?? 0) * level;
      }
    }
    return gain;
  }
}

// Seconds removed from the start of a narration buffer, to keep word timings on its clock.
const leads = new WeakMap<AudioBuffer, number>();
export const trimmedLead = (buffer: AudioBuffer) => leads.get(buffer) ?? 0;

export function narrationPlaybackBuffer(ctx: AudioContext, buffer: AudioBuffer, final: boolean) {
  normalizeSpeechBuffer(buffer);
  if (!buffer.numberOfChannels || !buffer.length) return buffer;
  let first = buffer.length;
  let last = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      if (Math.abs(samples[i] ?? 0) > 0.001) {
        first = Math.min(first, i);
        last = Math.max(last, i);
      }
    }
  }
  if (first >= last) return buffer;
  // Only remove codec/boundary silence, preserving 80 ms and all internal pauses.
  const pad = Math.round(buffer.sampleRate * 0.08);
  const begin = Math.min(Math.max(0, first - pad), Math.round(buffer.sampleRate * 0.35));
  const end = final
    ? buffer.length
    : Math.max(last + pad, buffer.length - Math.round(buffer.sampleRate * 0.8));
  const length = Math.min(buffer.length, end) - begin;
  if (length === buffer.length) return buffer;
  const trimmed = ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    trimmed.copyToChannel(buffer.getChannelData(channel).subarray(begin, begin + length), channel);
  leads.set(trimmed, begin / buffer.sampleRate);
  return trimmed;
}
