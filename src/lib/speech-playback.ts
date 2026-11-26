// Equal active-speech energy for short replies and long scenes, without changing
// paid recordings or flattening phrase dynamics. Shared by both decoded players.
export const SPEECH_RMS_TARGET = 0.19;
export const SPEECH_PEAK_LIMIT = 0.95;

export function normalizeSpeechBuffer(buffer: AudioBuffer): number {
  if (!buffer.numberOfChannels || !buffer.length) return 1;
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
  if (!active || !peak) return 1;
  const gain = Math.min(
    8,
    SPEECH_RMS_TARGET / Math.sqrt(energy / active),
    SPEECH_PEAK_LIMIT / peak,
  );
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] ?? 0) * gain;
  }
  return gain;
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
