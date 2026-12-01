// Caller audio for the live voice: the microphone is resampled to the provider's rate
// on the audio thread and handed over as small 16-bit mono frames.
import { REALTIME_SAMPLE_RATE } from "./realtime-audio";

export const CAPTURE_FRAME_SAMPLES = Math.round(REALTIME_SAMPLE_RATE * 0.04);

// Linear resampling of `input` (sampled at `ratio` input samples per output sample).
// `state` carries the read position and the last sample across blocks, so consecutive
// blocks join without a seam. Returns the number of samples written to `output`.
export function resampleBlock(
  input: Float32Array,
  output: Float32Array,
  ratio: number,
  state: { position: number; previous: number },
) {
  let written = 0;
  let position = state.position;
  while (position < input.length - 1 && written < output.length) {
    const index = Math.floor(position);
    const fraction = position - index;
    const before = index < 0 ? state.previous : (input[index] ?? 0);
    const after = input[index + 1] ?? 0;
    output[written++] = before + (after - before) * fraction;
    position += ratio;
  }
  state.position = position - input.length;
  state.previous = input[input.length - 1] ?? state.previous;
  return written;
}

// The same resampling, inlined: an audio worklet cannot import application modules.
const PROCESSOR = `
class CallerCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.ratio = sampleRate / options.processorOptions.rate;
    this.frame = new Int16Array(options.processorOptions.frame);
    this.filled = 0;
    this.position = 0;
    this.previous = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    let position = this.position;
    while (position < input.length - 1) {
      const index = Math.floor(position);
      const fraction = position - index;
      const before = index < 0 ? this.previous : input[index];
      const value = before + (input[index + 1] - before) * fraction;
      this.frame[this.filled++] = Math.max(-1, Math.min(1, value)) * 32767;
      if (this.filled === this.frame.length) {
        const full = this.frame.slice();
        this.port.postMessage(full.buffer, [full.buffer]);
        this.filled = 0;
      }
      position += this.ratio;
    }
    this.position = position - input.length;
    this.previous = input[input.length - 1];
    return true;
  }
}
registerProcessor("caller-capture", CallerCapture);
`;

// Starts handing `source` to `onFrame`; the returned function stops it.
export async function captureCaller(
  context: AudioContext,
  source: AudioNode,
  onFrame: (frame: ArrayBuffer) => void,
) {
  const url = URL.createObjectURL(new Blob([PROCESSOR], { type: "application/javascript" }));
  try {
    await context.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  const node = new AudioWorkletNode(context, "caller-capture", {
    numberOfInputs: 1,
    numberOfOutputs: 0,
    channelCount: 1,
    channelCountMode: "explicit",
    processorOptions: { rate: REALTIME_SAMPLE_RATE, frame: CAPTURE_FRAME_SAMPLES },
  });
  node.port.onmessage = ({ data }) => {
    if (data instanceof ArrayBuffer) onFrame(data);
  };
  source.connect(node);
  return () => {
    node.port.onmessage = null;
    try {
      source.disconnect(node);
    } catch {
      /* already disconnected */
    }
  };
}
