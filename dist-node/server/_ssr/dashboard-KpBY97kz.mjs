import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { C as ClientOnly, S as useRouter, x as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as accountToken } from "./account-B2XVc_MU.mjs";
import { r as useUniverse, t as replaceUniverse } from "./store-DgJGDVie.mjs";
import { n as useAccount } from "./AccountSession-AhGiXTMq.mjs";
import { r as AnimatePresence, t as useReducedMotion } from "../_libs/framer-motion+[...].mjs";
import { t as motion } from "../_libs/motion.mjs";
import { p as LockKeyhole } from "../_libs/lucide-react.mjs";
import { _ as callerQuiet, l as HANDOFF_SAFETY_MS } from "./world-context-0F3TxDaB.mjs";
import { c as groundedSoundAnchors, i as STORY_SOUNDS, o as ambienceTrim, r as STORY_AMBIENCES } from "./story-sounds-BPaynzPz.mjs";
import { t as REALTIME_SAMPLE_RATE } from "./ssr.mjs";
import { n as useServerFn, t as Button } from "./button-DORkgfuV.mjs";
import { a as speechTokens, i as speechGaps, o as spokenIndex, r as readSpokenWords, s as spokenStartsWith, t as earlySceneSchema } from "./story-stream-On0bRETl.mjs";
import { n as useSuspenseQuery } from "../_libs/tanstack__react-query.mjs";
import { n as loadUniverse } from "./cloud-world-BLd0ZBFM.mjs";
import { a as loadSphereStory, c as sphereStoryQuery, i as interruptedEveningQuery, n as getNarrationSegment, o as saveEarlyPlayback, r as getWaitingSpeech, s as saveSpherePlayback, t as Route } from "./dashboard-bH3PnKUD.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/dashboard-KpBY97kz.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var PARENT_HOLD_MS = 2e3;
var SPHERE_LABELS = {
	resting: "Разбудить Морфея",
	sleeping: "Разбудить Морфея",
	thinking: "Морфей думает. Нажмите, чтобы остановить",
	speaking: "Морфей говорит. Нажмите, чтобы остановить",
	listening: "Морфей слушает. Нажмите, чтобы остановить"
};
function createHoldGate(open, duration = PARENT_HOLD_MS) {
	let timer = null;
	const cancel = () => {
		if (timer !== null) clearTimeout(timer);
		timer = null;
	};
	return {
		start() {
			if (timer !== null) return;
			timer = setTimeout(() => {
				timer = null;
				open();
			}, duration);
		},
		cancel
	};
}
function ParentLock({ onOpen, onHoldStart }) {
	const [holding, setHolding] = (0, import_react.useState)(false);
	const [hint, setHint] = (0, import_react.useState)(0);
	const [hintVisible, setHintVisible] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		const show = window.setTimeout(() => setHintVisible(true), hint === 0 ? 900 : 0);
		const hide = window.setTimeout(() => setHintVisible(false), (hint === 0 ? 900 : 0) + 3500);
		return () => {
			window.clearTimeout(show);
			window.clearTimeout(hide);
		};
	}, [hint]);
	const callback = (0, import_react.useRef)(onOpen);
	const pointer = (0, import_react.useRef)(null);
	callback.current = onOpen;
	const warm = (0, import_react.useRef)(onHoldStart);
	warm.current = onHoldStart;
	const gate = (0, import_react.useMemo)(() => createHoldGate(() => {
		setHolding(false);
		try {
			navigator.vibrate?.(15);
		} catch {}
		callback.current();
	}), []);
	(0, import_react.useEffect)(() => {
		const cancel = () => {
			gate.cancel();
			setHolding(false);
			pointer.current = null;
		};
		const visibility = () => {
			if (document.hidden) cancel();
		};
		window.addEventListener("blur", cancel);
		document.addEventListener("visibilitychange", visibility);
		return () => {
			gate.cancel();
			window.removeEventListener("blur", cancel);
			document.removeEventListener("visibilitychange", visibility);
		};
	}, [gate]);
	function cancel() {
		gate.cancel();
		setHolding(false);
		pointer.current = null;
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "parent-access",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "parent-access-hint",
			"data-visible": hintVisible,
			"aria-hidden": "true",
			children: "Нажми и держи"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
			variant: "sphere",
			size: "default",
			className: "parent-lock",
			"aria-label": "Для родителей — удерживайте две секунды",
			title: "Для родителей — удерживайте две секунды",
			"data-holding": holding,
			onContextMenu: (event) => event.preventDefault(),
			onPointerDown: (event) => {
				if (!event.isPrimary || event.button !== 0) return;
				pointer.current = event.pointerId;
				event.currentTarget.setPointerCapture(event.pointerId);
				setHolding(true);
				setHint((value) => value + 1);
				warm.current?.();
				gate.start();
			},
			onPointerMove: (event) => {
				if (pointer.current !== event.pointerId) return;
				const bounds = event.currentTarget.getBoundingClientRect();
				if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) cancel();
			},
			onPointerUp: cancel,
			onPointerCancel: cancel,
			onLostPointerCapture: cancel,
			onKeyDown: (event) => {
				if (![" ", "Enter"].includes(event.key)) return;
				event.preventDefault();
				if (!event.repeat) {
					setHolding(true);
					warm.current?.();
					gate.start();
				}
			},
			onKeyUp: cancel,
			onBlur: cancel,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "parent-lock-glow",
					"aria-hidden": "true"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LockKeyhole, { "aria-hidden": "true" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Для родителей" })
			]
		})]
	});
}
var SPEECH_RMS_TARGET = .19;
var SPEECH_PEAK_LIMIT = .95;
function measureSpeech(buffer) {
	let peak = 0;
	let energy = 0;
	let active = 0;
	const block = Math.max(1, Math.round(buffer.sampleRate * .05));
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
			if (sum / (end - offset) > 1e-4) {
				energy += sum;
				active += end - offset;
			}
		}
	}
	return {
		peak,
		energy,
		active
	};
}
function scale(buffer, gain) {
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		const samples = buffer.getChannelData(channel);
		for (let i = 0; i < samples.length; i++) samples[i] = (samples[i] ?? 0) * gain;
	}
}
function normalizeSpeechBuffer(buffer) {
	if (!buffer.numberOfChannels || !buffer.length) return 1;
	const { peak, energy, active } = measureSpeech(buffer);
	if (!active || !peak) return 1;
	const gain = Math.min(8, SPEECH_RMS_TARGET / Math.sqrt(energy / active), SPEECH_PEAK_LIMIT / peak);
	scale(buffer, gain);
	return gain;
}
var SPEECH_EDGE_FADE_SECONDS = .006;
var SpeechLeveler = class {
	energy = 0;
	active = 0;
	apply(buffer, edges = true) {
		if (!buffer.numberOfChannels || !buffer.length) return 1;
		const { peak, energy, active } = measureSpeech(buffer);
		if (!active || !peak) return 1;
		this.energy += energy;
		this.active += active;
		const gain = Math.min(8, SPEECH_RMS_TARGET / Math.sqrt(this.energy / this.active), SPEECH_PEAK_LIMIT / peak);
		scale(buffer, gain);
		if (!edges) return gain;
		const fade = Math.min(Math.round(buffer.sampleRate * SPEECH_EDGE_FADE_SECONDS), Math.floor(buffer.length / 2));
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
};
var leads = /* @__PURE__ */ new WeakMap();
var trimmedLead = (buffer) => leads.get(buffer) ?? 0;
function narrationPlaybackBuffer(ctx, buffer, final) {
	normalizeSpeechBuffer(buffer);
	if (!buffer.numberOfChannels || !buffer.length) return buffer;
	let first = buffer.length;
	let last = 0;
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		const samples = buffer.getChannelData(channel);
		for (let i = 0; i < samples.length; i++) if (Math.abs(samples[i] ?? 0) > .001) {
			first = Math.min(first, i);
			last = Math.max(last, i);
		}
	}
	if (first >= last) return buffer;
	const pad = Math.round(buffer.sampleRate * .08);
	const begin = Math.min(Math.max(0, first - pad), Math.round(buffer.sampleRate * .35));
	const end = final ? buffer.length : Math.max(last + pad, buffer.length - Math.round(buffer.sampleRate * .8));
	const length = Math.min(buffer.length, end) - begin;
	if (length === buffer.length) return buffer;
	const trimmed = ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) trimmed.copyToChannel(buffer.getChannelData(channel).subarray(begin, begin + length), channel);
	leads.set(trimmed, begin / buffer.sampleRate);
	return trimmed;
}
var VOICE_CHAIN = {
	version: 2,
	tone: true,
	room: true,
	bands: [
		[
			170,
			2.2,
			.9
		],
		[
			3300,
			-2.5,
			1.2
		],
		[
			6800,
			-1.5,
			1.5
		]
	],
	taps: [
		[.019, .14],
		[.037, .1],
		[.061, .07],
		[.089, .045]
	],
	roomLevel: .35
};
function voiceTone(context, speech, extras) {
	if (!VOICE_CHAIN.tone) return speech;
	try {
		const rumble = context.createBiquadFilter();
		rumble.type = "highpass";
		rumble.frequency.value = 75;
		const nodes = [rumble, ...VOICE_CHAIN.bands.map(([frequency, gain, q]) => {
			const band = context.createBiquadFilter();
			band.type = "peaking";
			band.frequency.value = frequency;
			band.gain.value = gain;
			band.Q.value = q;
			return band;
		})];
		let tail = speech;
		for (const node of nodes) {
			tail.connect(node);
			tail = node;
		}
		extras.push(...nodes);
		return tail;
	} catch {
		return speech;
	}
}
function voiceRoom(context, source, extras) {
	if (!VOICE_CHAIN.room) return;
	try {
		const low = context.createBiquadFilter();
		low.type = "highpass";
		low.frequency.value = 240;
		const high = context.createBiquadFilter();
		high.type = "lowpass";
		high.frequency.value = 4600;
		const out = context.createGain();
		out.gain.value = VOICE_CHAIN.roomLevel;
		const taps = VOICE_CHAIN.taps.map(([time, level]) => {
			const delay = context.createDelay(.2);
			delay.delayTime.value = time;
			const gain = context.createGain();
			gain.gain.value = level;
			return {
				delay,
				gain
			};
		});
		for (const { delay, gain } of taps) {
			source.connect(delay);
			delay.connect(gain);
			gain.connect(low);
		}
		low.connect(high);
		high.connect(out);
		out.connect(context.destination);
		extras.push(low, high, out, ...taps.flatMap(({ delay, gain }) => [delay, gain]));
	} catch {}
}
var hub = null;
var captures = 0;
var AUDIO_INTERRUPTION_MS = 1200;
var interruptionListeners = /* @__PURE__ */ new Set();
function onAudioInterrupted(listener) {
	interruptionListeners.add(listener);
	return () => void interruptionListeners.delete(listener);
}
function watchInterruption(context) {
	if (typeof context.addEventListener !== "function") return;
	let ran = context.state === "running";
	let timer;
	context.addEventListener("statechange", () => {
		clearTimeout(timer);
		if (context.state === "running") {
			ran = true;
			return;
		}
		if (!ran || context.state === "closed" || hub?.context !== context) return;
		timer = setTimeout(() => {
			if (hub?.context !== context || context.state === "running" || context.state === "closed") return;
			interruptionListeners.forEach((listener) => listener());
		}, AUDIO_INTERRUPTION_MS);
	});
}
function audioIsCurrent(lease) {
	return hub?.context === lease.context;
}
function resetAudio() {
	const old = hub;
	hub = null;
	if (!old) return;
	if (old.context.state !== "closed") old.context.close().catch(() => {});
}
function sessionType(type) {
	if (typeof navigator === "undefined") return;
	const session = navigator.audioSession;
	try {
		if (session) session.type = type;
	} catch {}
}
function acquireAudio() {
	if (!hub || hub.context.state === "closed") {
		const context = new AudioContext({ latencyHint: "interactive" });
		try {
			const speech = context.createGain();
			const ambience = context.createGain();
			const compressor = context.createDynamicsCompressor();
			compressor.threshold.value = -5;
			compressor.knee.value = 4;
			compressor.ratio.value = 3;
			compressor.attack.value = .005;
			compressor.release.value = .25;
			const extras = [];
			const voice = voiceTone(context, speech, extras);
			voice.connect(compressor).connect(context.destination);
			voiceRoom(context, voice, extras);
			ambience.connect(context.destination);
			hub = {
				context,
				speech,
				ambience,
				compressor,
				extras,
				owners: 0
			};
			watchInterruption(context);
		} catch (error) {
			context.close().catch(() => {});
			throw error;
		}
	}
	const owned = hub;
	owned.owners++;
	sessionType(captures ? "auto" : "playback");
	let released = false;
	return {
		context: owned.context,
		speech: owned.speech,
		ambience: owned.ambience,
		release() {
			if (released) return;
			released = true;
			if (--owned.owners > 0) return;
			owned.speech.disconnect();
			owned.ambience.disconnect();
			owned.compressor.disconnect();
			owned.extras.forEach((node) => node.disconnect());
			if (hub === owned) hub = null;
			if (owned.context.state !== "closed") owned.context.close().catch(() => {});
		}
	};
}
function beginAudioCapture() {
	captures++;
	sessionType("auto");
	let released = false;
	return () => {
		if (released) return;
		released = true;
		captures = Math.max(0, captures - 1);
		if (!captures) {
			sessionType("playback");
			if (hub) hub.context.resume().catch(() => {});
		}
	};
}
var SENTENCE_JOIN_SECONDS = .3;
var FIRST_BUFFER_SECONDS = .06;
var GREETING_GUARD_MS = 12e3;
function microphoneOpen(state) {
	if (state.muted || state.preparingStory) return false;
	if (state.guardedMs > 45e3) return true;
	const wait = state.handedOver === false ? 900 : 220;
	return !state.speechBusy && state.sinceSpeechMs >= wait;
}
var LiveSpeechPlayer = class {
	emit;
	context = null;
	audio = null;
	meter = null;
	revision = 0;
	leveler = new SpeechLeveler();
	handedOver = true;
	chunks = /* @__PURE__ */ new Map();
	pending = /* @__PURE__ */ new Set();
	sources = /* @__PURE__ */ new Set();
	chain = Promise.resolve();
	nextTime = 0;
	blockedBuffers = [];
	lastStream;
	constructor(emit) {
		this.emit = emit;
	}
	unlock() {
		this.audio ??= acquireAudio();
		this.context = this.audio.context;
		if (!this.meter) {
			this.meter = this.context.createAnalyser();
			this.meter.fftSize = 256;
			this.meter.connect(this.audio.speech);
		}
		this.context.resume().catch(() => this.emit({ type: "app.playback.blocked" }));
	}
	get busy() {
		return this.pending.size > 0 || this.sources.size > 0 || this.blockedBuffers.length > 0;
	}
	get speaking() {
		return [...this.sources].some((source) => source.context.currentTime >= (this.startTimes.get(source) ?? Infinity));
	}
	startTimes = /* @__PURE__ */ new Map();
	amplitude(samples) {
		if (!this.meter || !this.sources.size) return 0;
		this.meter.getByteTimeDomainData(samples);
		return Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length);
	}
	receive(event) {
		const revision = event["revision"];
		if (event.type === "app.speech.interrupted" && typeof revision === "number") {
			this.interrupt(revision);
			return;
		}
		const id = event["sequence"];
		if (typeof revision !== "number" || revision < this.revision || typeof id !== "number") return;
		if (revision > this.revision) this.interrupt(revision);
		if (event.type === "app.speech.pending") {
			this.pending.add(id);
			this.handedOver = event["handover"] !== false;
			return;
		}
		if (event.type === "app.speech.end") {
			this.chain = this.chain.then(() => {
				if (revision !== this.revision) return;
				this.pending.delete(id);
				this.handedOver = event["handover"] !== false;
			});
			return;
		}
		const stream = event.type === "app.speech.audio";
		if (!stream && event.type !== "app.speech.chunk" || typeof event["data"] !== "string") return;
		this.chunks.set(id, (this.chunks.get(id) ?? "") + event["data"]);
		if (!event["final"]) return;
		const encoded = this.chunks.get(id);
		this.chunks.delete(id);
		if (!encoded) return;
		const handoff = event["handoff"] === true;
		this.chain = this.chain.then(async () => {
			if (revision !== this.revision) return;
			try {
				this.unlock();
				const ctx = this.context;
				if (!ctx) return;
				const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
				let buffer;
				if (stream) {
					const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
					if (!samples.length) return;
					buffer = ctx.createBuffer(1, samples.length, REALTIME_SAMPLE_RATE);
					const channel = buffer.getChannelData(0);
					for (let i = 0; i < samples.length; i++) channel[i] = (samples[i] ?? 0) / 32768;
					this.leveler.apply(buffer, false);
				} else {
					buffer = await ctx.decodeAudioData(bytes.buffer);
					if (revision !== this.revision) return;
					this.leveler.apply(buffer);
					this.pending.delete(id);
				}
				if (ctx.state !== "running") {
					this.blockedBuffers.push({
						buffer,
						handoff,
						...stream ? { stream: id } : {}
					});
					this.emit({ type: "app.playback.blocked" });
				} else this.schedule(buffer, handoff, revision, stream ? id : void 0);
			} catch {
				if (revision === this.revision) {
					this.pending.delete(id);
					this.emit({
						type: "app.error",
						error: { message: "Не удалось воспроизвести голос Яндекса." }
					});
				}
			}
		});
	}
	schedule(buffer, handoff, revision, stream) {
		const ctx = this.context;
		if (!ctx || !this.meter) return;
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.connect(this.meter);
		const joined = stream !== void 0 && stream === this.lastStream;
		this.lastStream = stream;
		const start = this.nextTime > ctx.currentTime ? joined ? this.nextTime : Math.max(ctx.currentTime + .02, this.nextTime + SENTENCE_JOIN_SECONDS) : ctx.currentTime + FIRST_BUFFER_SECONDS;
		this.nextTime = start + buffer.duration;
		this.sources.add(source);
		this.startTimes.set(source, start);
		source.onended = () => {
			this.sources.delete(source);
			this.startTimes.delete(source);
			source.disconnect();
			if (revision !== this.revision) return;
			if (handoff) this.emit({ type: "app.speech.handoff.completed" });
		};
		source.start(start);
	}
	async resume() {
		this.unlock();
		await this.context?.resume();
		if (this.context?.state !== "running") return;
		this.blockedBuffers.splice(0).forEach(({ buffer, handoff, stream }) => this.schedule(buffer, handoff, this.revision, stream));
		this.emit({ type: "app.playback.resumed" });
	}
	interrupt(revision = this.revision + 1) {
		this.revision = revision;
		this.sources.forEach((source) => {
			source.onended = null;
			try {
				source.stop();
			} catch {}
			source.disconnect();
		});
		this.sources.clear();
		this.startTimes.clear();
		this.pending.clear();
		this.handedOver = true;
		this.chunks.clear();
		this.chain = Promise.resolve();
		this.blockedBuffers = [];
		this.nextTime = 0;
		this.lastStream = void 0;
	}
	close() {
		this.interrupt();
		this.meter?.disconnect();
		this.audio?.release();
		this.audio = null;
		this.context = null;
		this.meter = null;
	}
};
var CAPTURE_FRAME_SAMPLES = Math.round(REALTIME_SAMPLE_RATE * .04);
var PROCESSOR = `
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
async function captureCaller(context, source, onFrame) {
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
		processorOptions: {
			rate: REALTIME_SAMPLE_RATE,
			frame: CAPTURE_FRAME_SAMPLES
		}
	});
	node.port.onmessage = ({ data }) => {
		if (data instanceof ArrayBuffer) onFrame(data);
	};
	source.connect(node);
	return () => {
		node.port.onmessage = null;
		try {
			source.disconnect(node);
		} catch {}
	};
}
var initialState = {
	status: "idle",
	error: null,
	hasConnected: false,
	finalized: null,
	muted: false,
	playbackBlocked: false
};
function useLiveVoice(options = {}) {
	const audioRef = (0, import_react.useRef)(null);
	const level = (0, import_react.useRef)(0);
	const [phase, setPhase] = (0, import_react.useState)("thinking");
	const controller = (0, import_react.useRef)(null);
	const mounted = (0, import_react.useRef)(false);
	const latest = (0, import_react.useRef)(options);
	const [call, setCall] = (0, import_react.useState)(initialState);
	(0, import_react.useEffect)(() => {
		latest.current = options;
	});
	(0, import_react.useEffect)(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			const voice = controller.current;
			controller.current = null;
			voice?.stop();
		};
	}, []);
	const start = (0, import_react.useCallback)(() => {
		if (!mounted.current) return;
		const previous = controller.current;
		if (previous) {
			if (!previous.ending()) return;
			controller.current = null;
			previous.abandon();
		}
		let endpoint;
		try {
			endpoint = new URL(latest.current.url ?? "/api/live", window.location.href);
			if (endpoint.protocol === "https:") endpoint.protocol = "wss:";
			if (endpoint.protocol === "http:") endpoint.protocol = "ws:";
		} catch {
			setCall((previous) => ({
				...previous,
				error: "Не удалось открыть голосовую связь."
			}));
			return;
		}
		const voice = createLiveVoice({
			url: endpoint.href,
			startData: () => latest.current.startData?.() ?? Promise.reject(/* @__PURE__ */ new Error("Войдите в аккаунт через замочек.")),
			onEvent(event) {
				if (!mounted.current || controller.current !== voice) return;
				if (event.type === "app.audio.level") {
					level.current = typeof event["level"] === "number" ? event["level"] : 0;
					const next = event["phase"];
					if (next === "speaking" || next === "listening" || next === "thinking") setPhase(next);
					return;
				}
				if (event.type === "app.connected") {
					setPhase("thinking");
					setCall((previous) => ({
						...previous,
						status: "connected",
						hasConnected: true
					}));
				} else if (event.type === "app.stopping") setCall((previous) => ({
					...previous,
					status: "stopping",
					playbackBlocked: false
				}));
				else if (event.type === "app.closed") {
					controller.current = null;
					level.current = 0;
					setCall((previous) => ({
						...previous,
						status: "closed",
						muted: false,
						playbackBlocked: false,
						finalized: event.finalized === true
					}));
				} else if (event.type === "app.playback.blocked" || event.type === "app.playback.resumed") setCall((previous) => ({
					...previous,
					playbackBlocked: event.type === "app.playback.blocked"
				}));
				else if ([
					"app.error",
					"gateway.error",
					"error"
				].includes(event.type)) setCall((previous) => ({
					...previous,
					error: event.error?.message ?? "Не удалось получить голосовой ответ."
				}));
				try {
					Promise.resolve(latest.current.onEvent?.(event)).catch(() => {
						console.error("Live UI event handler failed");
					});
				} catch {
					console.error("Live UI event handler failed");
				}
			}
		});
		controller.current = voice;
		level.current = 0;
		setPhase("thinking");
		setCall({
			...initialState,
			status: "connecting"
		});
		voice.start();
	}, []);
	const stop = (0, import_react.useCallback)(() => {
		controller.current?.stop();
	}, []);
	const pause = (0, import_react.useCallback)(() => {
		controller.current?.interrupt();
	}, []);
	const setMuted = (0, import_react.useCallback)((muted) => {
		if (controller.current?.setMuted(muted)) setCall((previous) => ({
			...previous,
			muted
		}));
	}, []);
	const resumePlayback = (0, import_react.useCallback)(() => {
		controller.current?.resumePlayback();
	}, []);
	return {
		...call,
		audioRef,
		level,
		phase,
		start,
		stop,
		pause,
		setMuted,
		resumePlayback
	};
}
function createLiveVoice(options) {
	let state = "idle";
	let socket;
	let microphone;
	let heartbeat;
	let deadline;
	let lastAck = 0;
	let finalized = false;
	let interrupted = false;
	let muteTimer;
	let muted = false;
	let preparingStory = false;
	let analysis;
	let analysisLease;
	let micSource;
	let releaseCapture;
	let stopCapture;
	let micAnalyser;
	const speech = new LiveSpeechPlayer((event) => options.onEvent(event));
	let animation = 0;
	let lastSpeech = 0;
	let lastBusy = -Infinity;
	let guardStart = 0;
	let micOpen = false;
	let quietSince = 0;
	let quietReported = false;
	let awaitingGreeting = true;
	let greetingLimit;
	let heardOutput = false;
	const samples = /* @__PURE__ */ new Uint8Array(256);
	function amplitude(analyser) {
		if (!analyser) return 0;
		analyser.getByteTimeDomainData(samples);
		return Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length);
	}
	function setMicOpen(open) {
		micOpen = open;
		microphone?.getAudioTracks().forEach((track) => {
			track.enabled = open;
		});
	}
	function measure() {
		if (state === "stopping" || state === "closed") return;
		const input = muted || !micOpen ? 0 : amplitude(micAnalyser);
		const output = speech.amplitude(samples);
		let phase = "listening";
		if (output > .006) {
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
			guardedMs: guardStart ? now - guardStart : 0
		});
		if (open) guardStart = 0;
		if (!open || input > .018) {
			quietSince = 0;
			if (!open) quietReported = false;
		} else quietSince ||= now;
		if (state === "active" && callerQuiet({
			open,
			quietMs: quietSince ? now - quietSince : 0,
			reported: quietReported
		})) {
			quietReported = true;
			send({ type: "app.caller.quiet" });
		}
		if (open !== micOpen) setMicOpen(open);
		if (speech.speaking || now - lastSpeech < 220 && heardOutput) phase = "speaking";
		else if (preparingStory || speech.busy || !open && !muted) phase = "thinking";
		options.onEvent({
			type: "app.audio.level",
			level: Math.min(1, Math.max(input, output) * 5),
			phase
		});
		animation = requestAnimationFrame(measure);
	}
	function starting() {
		return state === "starting";
	}
	function send(event) {
		if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event));
	}
	function sendCallerAudio(frame) {
		if (state !== "active" || preparingStory) return;
		if (socket?.readyState === WebSocket.OPEN) socket.send(frame);
	}
	function stopAudio() {
		speech.close();
		cancelAnimationFrame(animation);
		stopCapture?.();
		stopCapture = void 0;
		micSource?.disconnect();
		micAnalyser?.disconnect();
		analysisLease?.release();
		analysisLease = void 0;
		microphone?.getTracks().forEach((track) => track.stop());
		releaseCapture?.();
		releaseCapture = void 0;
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
		options.onEvent({
			type: "app.closed",
			finalized,
			interrupted
		});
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
		deadline = setTimeout(release, 15e3);
		options.onEvent({ type: "app.stopping" });
		if (!socket || socket.readyState !== WebSocket.OPEN) release();
	}
	function interrupt() {
		if (state === "active") interrupted = true;
		stop();
	}
	function setMuted(value) {
		if (state !== "starting" && state !== "active") return false;
		muted = value;
		setMicOpen(!muted && !preparingStory && !awaitingGreeting && !speech.busy);
		return true;
	}
	async function resumePlayback() {
		if (state !== "starting" && state !== "active") return;
		try {
			await speech.resume();
			if (state === "starting" || state === "active") options.onEvent({ type: "app.playback.resumed" });
		} catch {
			if (state === "starting" || state === "active") options.onEvent({ type: "app.playback.blocked" });
		}
	}
	function fail(message) {
		if (state === "stopping" || state === "closed") return;
		if (state === "active") interrupted = true;
		options.onEvent({
			type: "app.error",
			error: { message }
		});
		stop();
	}
	function pulse() {
		if (state !== "active") return;
		if (Date.now() - lastAck >= 5e3) return fail("Связь с Морфеем потеряна.");
		try {
			send({ type: "gateway.heartbeat" });
		} catch {
			fail("Не удалось продолжить разговор.");
		}
	}
	let relayReady = false;
	let microphoneReady = false;
	function activate() {
		if (!starting() || !relayReady || !microphoneReady) return;
		state = "active";
		clearTimeout(deadline);
		lastAck = Date.now();
		heartbeat = setInterval(pulse, 1e3);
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
			const credentials = options.startData().then((value) => ({ value }), () => ({ value: null }));
			analysisLease = acquireAudio();
			analysis = analysisLease.context;
			analysis.resume().catch(() => {});
			releaseCapture = beginAudioCapture();
			const result = await credentials;
			if (!result.value) throw new Error("Account unavailable");
			const authentication = result.value;
			if (!starting()) return;
			socket = new WebSocket(options.url);
			socket.binaryType = "arraybuffer";
			deadline = setTimeout(() => fail("Морфей не смог подключиться."), 5e4);
			socket.onopen = () => {
				if (!starting()) return release();
				send({
					type: "app.start",
					...authentication,
					timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
				});
			};
			socket.onmessage = ({ data }) => {
				if (typeof data !== "string") return;
				let event;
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
					} else if (event.type === "app.story.preparing.cancelled") preparingStory = false;
					if (event.type.startsWith("app.speech.")) speech.receive(event);
					if (event.type === "app.speech.pending" || event.type === "app.greeting.error") awaitingGreeting = false;
					if (event.type === "app.session.ready") {
						relayReady = true;
						activate();
					} else if (event.type === "gateway.heartbeat.ack") lastAck = Date.now();
					else if (event.type === "session.closed") {
						finalized = typeof event.usage?.seconds === "number" && Number.isFinite(event.usage.seconds) && event.usage.seconds >= 0;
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
				if (state !== "stopping" && state !== "closed") options.onEvent({
					type: "app.error",
					error: { message: "Связь с Морфеем прервалась." }
				});
				release();
			};
			const stream = await navigator.mediaDevices.getUserMedia({ audio: {
				echoCancellation: true,
				noiseSuppression: true
			} });
			microphone = stream;
			if (!starting()) {
				stream.getTracks().forEach((track) => track.stop());
				return;
			}
			for (const track of stream.getAudioTracks()) {
				track.enabled = micOpen;
				track.addEventListener("ended", interrupt);
				track.addEventListener("mute", () => {
					clearTimeout(muteTimer);
					muteTimer = setTimeout(() => {
						if (track.muted) interrupt();
					}, 1500);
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
			fail(error instanceof DOMException && error.name === "NotAllowedError" ? "Микрофон недоступен. Разрешите его в настройках браузера и коснитесь Морфея снова." : "Не удалось подключить разговор. Проверьте микрофон и связь, затем коснитесь Морфея ещё раз.");
		}
	}
	return {
		start,
		stop,
		interrupt,
		setMuted,
		resumePlayback,
		ending: () => state === "stopping",
		abandon: release
	};
}
var sounds$1 = [
	{
		kind: "click",
		pattern: /(?:щёлк|щелк|клац|повернул[аи]?\s+ключ|провернул[аи]?\s+ключ)/iu
	},
	{
		kind: "chime",
		pattern: /(?:зазвен|звяк|прозвен|перезвон)/iu
	},
	{
		kind: "water",
		pattern: /(?:зажурч|журча|заплеск|плеснул|бульк)/iu
	},
	{
		kind: "wind",
		pattern: /(?:поду[лв]|зашелест|шелестел|зашурш).*?(?:ветер|ветерок|листв)|(?:ветер|ветерок).*?(?:поду[лв]|шелест|шурш)/iu
	},
	{
		kind: "steps",
		pattern: /(?:зашагал|затопал|послышались\s+(?:тихие\s+)?шаги)/iu
	},
	{
		kind: "door",
		pattern: /(?:скрипнул|заскрипел)[аио]?\s+(?:деревянн\S*\s+)?двер|двер\S*\s+(?:тихо\s+)?(?:скрипнул|заскрипел)/iu
	},
	{
		kind: "pages",
		pattern: /(?:перелист|перевернул)\S*\s+(?:страниц|лист)|(?:зашелест|зашурш)\S*\s+страниц/iu
	},
	{
		kind: "bell",
		pattern: /(?:колокол|колокольчик)\S*\s+(?:зазвен|прозвен)|(?:зазвен|прозвен)\S*\s+колокол/iu
	},
	{
		kind: "owl",
		pattern: /сов\S*\s+(?:ухнул|заухал)|(?:ухнул|заухал)\S*\s+сов/iu
	},
	{
		kind: "purr",
		pattern: /(?:замурлык|мурлыкнул|замурч)/iu
	},
	{
		kind: "fire",
		pattern: /(?:затрещ|потрескив)\S*\s+(?:огонь|костёр|костер|полень)|(?:огонь|костёр|костер|полень)\S*\s+(?:тихо\s+)?(?:затрещ|потрескив)/iu
	},
	{
		kind: "twig",
		pattern: /(?:хрустнул|треснул)\S*\s+(?:веточ|ветк)|(?:веточ|ветк)\S*\s+(?:хрустнул|треснул)/iu
	},
	{
		kind: "splash",
		pattern: /(?:всплеск|плюхнул|плеснул)/iu
	},
	{
		kind: "rain",
		pattern: /(?:застучал|зашумел)\S*\s+дожд|дожд\S*\s+(?:тихо\s+)?(?:застучал|зашумел)/iu
	},
	{
		kind: "birds",
		pattern: /(?:зачирик|защебет|чирикнул)/iu
	},
	{
		kind: "clock",
		pattern: /(?:час\S*\s+(?:затикал|тикал)|(?:затикал|тикал)\S*\s+час)/iu
	},
	{
		kind: "cloth",
		pattern: /(?:зашурш|зашелест)\S*\s+(?:плащ|ткан|рукав)/iu
	},
	{
		kind: "knock",
		pattern: /(?:постучал|стукнул)\S*\s+(?:в\s+двер|по\s+дерев)/iu
	},
	{
		kind: "wings",
		pattern: /(?:взмахнул|захлопал)\S*\s+крыл/iu
	},
	{
		kind: "sparkle",
		pattern: /(?:волшебн\S*|серебрист\S*)\s+(?:пыл\S*|искр\S*)\s+(?:зазвен|запел)/iu
	}
];
function sceneSoundCues(text, prefix = "", anchors) {
	const sentences = text.match(/[^.!?…]+[.!?…]*|\S.+$/gu) ?? [];
	const weight = (value) => (value.match(/\S+/gu)?.length ?? 0) + (value.match(/[,;:—.!?…]/gu)?.length ?? 0) * .55;
	const total = weight(prefix) + weight(text);
	if (total <= 0) return [];
	if (anchors?.length) {
		const cues = [];
		const lead = speechTokens(prefix).length;
		const spokenTotal = lead + speechTokens(text).length;
		const ordered = groundedSoundAnchors(text, anchors).sort((a, b) => text.indexOf(a.anchor) - text.indexOf(b.anchor));
		for (const cue of ordered) {
			const from = text.indexOf(cue.anchor);
			const at = cue.when === "at";
			const upTo = text.slice(0, at ? from : from + cue.anchor.length);
			const progress = (weight(prefix) + weight(upTo)) / total;
			if (cues.some((previous) => Math.abs(previous.progress - progress) < .03)) continue;
			const tokens = speechTokens(text.slice(0, from + cue.anchor.length));
			const first = speechTokens(text.slice(0, from)).length;
			const index = at ? first : tokens.length - 1;
			const token = at ? speechTokens(cue.anchor)[0] : tokens.at(-1);
			cues.push({
				id: cues.length,
				kind: cue.kind,
				progress,
				...cue.count && cue.count > 1 ? { count: cue.count } : {},
				...at ? { when: "at" } : {},
				...token && index >= 0 ? { word: {
					token,
					index: lead + index,
					total: spokenTotal
				} } : {}
			});
		}
		return cues;
	}
	let before = weight(prefix);
	const cues = [];
	for (const sentence of sentences) {
		const found = /(?:не|никогда\s+не)\s+(?:щёлк|щелк|зазвен|поду|зажурч|зашаг|затоп|плес|бульк)/iu.test(sentence) ? void 0 : sounds$1.find((sound) => sound.pattern.test(sentence));
		if (found && cues.length < 2) {
			const match = found.pattern.exec(sentence);
			if (match) {
				const progress = Math.min(.86, (before + weight(sentence.slice(0, match.index + match[0].length))) / total);
				if (!cues.some((cue) => cue.kind === found.kind || Math.abs(cue.progress - progress) < .12)) cues.push({
					id: cues.length,
					kind: found.kind,
					progress
				});
			}
		}
		before += weight(sentence);
	}
	return cues;
}
function timedSoundCues(cues, duration, spoken, unspokenLead = 0) {
	if (!Number.isFinite(duration) || duration <= 0) return [];
	let pauses;
	return cues.map((cue) => {
		let time = cue.progress * duration;
		if (spoken?.words.length && cue.word) {
			const word = spoken.words[spokenIndex(spoken.words, cue.word.token, Math.max(0, cue.word.index - unspokenLead), Math.max(1, cue.word.total - unspokenLead))];
			if (word) {
				time = (cue.when === "at" ? word[1] : word[2] + 60) / 1e3 - spoken.lead;
				if (cue.when !== "at") {
					pauses ??= speechGaps(spoken.words, spoken.lead, .45);
					const from = time;
					const pause = pauses.find((gap) => gap.from >= from - .07 && gap.from - from <= .7);
					if (pause) time = pause.from + .06;
				}
			}
		}
		return {
			...cue,
			time: Math.min(duration, Math.max(0, time))
		};
	});
}
function crossedSoundCues(cues, previous, current, duration, finalScene) {
	if (!Number.isFinite(duration) || duration <= 0 || current <= previous) return [];
	if (current - previous > 1.5) return [];
	const guard = finalScene ? 12 : .6;
	return cues.filter((cue) => {
		const time = cue.time ?? cue.progress * duration;
		return time > previous && time <= current && time < duration - guard;
	});
}
var MIX = {
	musicUnderVoice: .035,
	musicInPause: .11,
	musicAlone: .16,
	ambienceUnderVoice: .16,
	ambienceOpen: .3,
	pause: .55,
	effectHold: .9
};
var unit = (value) => Math.max(0, Math.min(1, value));
var depth = (breath) => typeof breath === "number" ? unit(breath) : +breath;
var OUTRO_MS = 7e3;
function outroFade(leftMs) {
	const left = unit(leftMs / OUTRO_MS);
	return MIX.musicInPause / MIX.musicAlone * left ** 1.5;
}
function soundscapeGain(speaking, ending = 1, breath = false) {
	const under = MIX.musicUnderVoice + (MIX.musicInPause - MIX.musicUnderVoice) * depth(breath);
	return (speaking ? under : MIX.musicAlone) * unit(ending);
}
function ambienceGain(speaking, ending = 1, breath = false) {
	const under = MIX.ambienceUnderVoice + (MIX.ambienceOpen - MIX.ambienceUnderVoice) * depth(breath);
	return (speaking ? under : MIX.ambienceOpen) * unit(ending);
}
function breathDepth(gaps, elapsed) {
	const gap = gaps.find((entry) => elapsed > entry.from + .1 && elapsed < entry.to - .22);
	if (!gap) return 0;
	return Math.max(.35, unit((gap.to - gap.from - MIX.pause) / .5));
}
var sphere_bed_asset_default = {
	version: 1,
	asset_id: "410cbb0e-5f0c-4d30-930c-0a71ad8bc982",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/410cbb0e-5f0c-4d30-930c-0a71ad8bc982/sphere-bed.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/410cbb0e-5f0c-4d30-930c-0a71ad8bc982/sphere-bed.mp3",
	original_filename: "sphere-bed.mp3",
	size: 1384941,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T10:21:38Z"
};
var localSound = (pointer) => `/sounds/${pointer.original_filename}`;
var original_filename$362 = "amb-engine-60.mp3";
var original_filename$361 = "amb-forest-140.mp3";
var original_filename$360 = "amb-garden-120.mp3";
var original_filename$359 = "amb-night-100.mp3";
var original_filename$358 = "amb-rain_shelter-60.mp3";
var original_filename$357 = "amb-riverbank-120.mp3";
var original_filename$356 = "amb-sea-160.mp3";
var original_filename$355 = "amb-space_station-60.mp3";
var original_filename$354 = "amb-stream-65.mp3";
var original_filename$353 = "amb-street-83.mp3";
var original_filename$352 = "amb-summer_field-120.mp3";
var original_filename$351 = "amb-underwater-120.mp3";
var original_filename$350 = "amb-ventilation-120.mp3";
var original_filename$349 = "amb-wind-140.mp3";
var original_filename$348 = "amb-workshop-60.mp3";
var original_filename$347 = "sfx-air_hiss-01.mp3";
var original_filename$346 = "sfx-air_hiss-02.mp3";
var original_filename$345 = "sfx-bag-01.mp3";
var original_filename$344 = "sfx-bag-02.mp3";
var original_filename$343 = "sfx-bag-03.mp3";
var original_filename$342 = "sfx-bag-04.mp3";
var original_filename$341 = "sfx-bag-05.mp3";
var original_filename$340 = "sfx-bark-01.mp3";
var original_filename$339 = "sfx-bark-02.mp3";
var original_filename$338 = "sfx-beads-01.mp3";
var original_filename$337 = "sfx-beep_electronic-01.mp3";
var original_filename$336 = "sfx-beep_electronic-02.mp3";
var original_filename$335 = "sfx-beep_electronic-03.mp3";
var original_filename$334 = "sfx-bell-01.mp3";
var original_filename$333 = "sfx-bell-02.mp3";
var original_filename$332 = "sfx-bell-03.mp3";
var original_filename$331 = "sfx-bike_bell-01.mp3";
var original_filename$330 = "sfx-bike_horn-01.mp3";
var original_filename$329 = "sfx-bike_spokes-01.mp3";
var original_filename$328 = "sfx-boil-01.mp3";
var original_filename$327 = "sfx-book-01.mp3";
var original_filename$326 = "sfx-book-02.mp3";
var original_filename$325 = "sfx-book-03.mp3";
var original_filename$324 = "sfx-book-04.mp3";
var original_filename$323 = "sfx-bottle-01.mp3";
var original_filename$322 = "sfx-bubbles-01.mp3";
var original_filename$321 = "sfx-bubbles-02.mp3";
var original_filename$320 = "sfx-bubbles-03.mp3";
var original_filename$319 = "sfx-bubbles-04.mp3";
var original_filename$318 = "sfx-bubbles-05.mp3";
var original_filename$317 = "sfx-button_push-01.mp3";
var original_filename$316 = "sfx-button_push-02.mp3";
var original_filename$315 = "sfx-buzz-01.mp3";
var original_filename$314 = "sfx-buzz-02.mp3";
var original_filename$313 = "sfx-camera-01.mp3";
var original_filename$312 = "sfx-camera-02.mp3";
var original_filename$311 = "sfx-camera-03.mp3";
var original_filename$310 = "sfx-car_motor-01.mp3";
var original_filename$309 = "sfx-chain-01.mp3";
var original_filename$308 = "sfx-chain-02.mp3";
var original_filename$307 = "sfx-chain-03.mp3";
var original_filename$306 = "sfx-cicada-01.mp3";
var original_filename$305 = "sfx-cicada-02.mp3";
var original_filename$304 = "sfx-clap-01.mp3";
var original_filename$303 = "sfx-clip-01.mp3";
var original_filename$302 = "sfx-clip-02.mp3";
var original_filename$301 = "sfx-clip-03.mp3";
var original_filename$300 = "sfx-clock_wind-01.mp3";
var original_filename$299 = "sfx-clock_wind-02.mp3";
var original_filename$298 = "sfx-clock_wind-03.mp3";
var original_filename$297 = "sfx-cloth-01.mp3";
var original_filename$296 = "sfx-cloth-02.mp3";
var original_filename$295 = "sfx-cloth_heavy-01.mp3";
var original_filename$294 = "sfx-coins-01.mp3";
var original_filename$293 = "sfx-coins-02.mp3";
var original_filename$292 = "sfx-coins-03.mp3";
var original_filename$291 = "sfx-coins-04.mp3";
var original_filename$290 = "sfx-coins-05.mp3";
var original_filename$289 = "sfx-crack-01.mp3";
var original_filename$288 = "sfx-crack-02.mp3";
var original_filename$287 = "sfx-crack-03.mp3";
var original_filename$286 = "sfx-creak-01.mp3";
var original_filename$285 = "sfx-creak-02.mp3";
var original_filename$284 = "sfx-creak-03.mp3";
var original_filename$283 = "sfx-creak-04.mp3";
var original_filename$282 = "sfx-creak-05.mp3";
var original_filename$281 = "sfx-cricket-01.mp3";
var original_filename$280 = "sfx-crow-01.mp3";
var original_filename$279 = "sfx-crumple-01.mp3";
var original_filename$278 = "sfx-crumple-02.mp3";
var original_filename$277 = "sfx-cutting_board-01.mp3";
var original_filename$276 = "sfx-dishes-01.mp3";
var original_filename$275 = "sfx-dishes-02.mp3";
var original_filename$274 = "sfx-dishes-03.mp3";
var original_filename$273 = "sfx-door_close-01.mp3";
var original_filename$272 = "sfx-door_close-02.mp3";
var original_filename$271 = "sfx-door_close-03.mp3";
var original_filename$270 = "sfx-door_close-04.mp3";
var original_filename$269 = "sfx-door_close-05.mp3";
var original_filename$268 = "sfx-door_open-01.mp3";
var original_filename$267 = "sfx-door_open-02.mp3";
var original_filename$266 = "sfx-drip-01.mp3";
var original_filename$265 = "sfx-drip-02.mp3";
var original_filename$264 = "sfx-drip-03.mp3";
var original_filename$263 = "sfx-drip-04.mp3";
var original_filename$262 = "sfx-drip-05.mp3";
var original_filename$261 = "sfx-drop_metal-01.mp3";
var original_filename$260 = "sfx-drop_metal-02.mp3";
var original_filename$259 = "sfx-drop_metal-03.mp3";
var original_filename$258 = "sfx-drop_metal-04.mp3";
var original_filename$257 = "sfx-drop_metal-05.mp3";
var original_filename$256 = "sfx-drop_wood-01.mp3";
var original_filename$255 = "sfx-drop_wood-02.mp3";
var original_filename$254 = "sfx-drop_wood-03.mp3";
var original_filename$253 = "sfx-drop_wood-04.mp3";
var original_filename$252 = "sfx-drop_wood-05.mp3";
var original_filename$251 = "sfx-drum-01.mp3";
var original_filename$250 = "sfx-drum-02.mp3";
var original_filename$249 = "sfx-drum-03.mp3";
var original_filename$248 = "sfx-finger_snap-01.mp3";
var original_filename$247 = "sfx-flap_sail-01.mp3";
var original_filename$246 = "sfx-flap_sail-02.mp3";
var original_filename$245 = "sfx-frog-01.mp3";
var original_filename$244 = "sfx-frog-02.mp3";
var original_filename$243 = "sfx-frog-03.mp3";
var original_filename$242 = "sfx-frog-04.mp3";
var original_filename$241 = "sfx-gears-01.mp3";
var original_filename$240 = "sfx-gears-02.mp3";
var original_filename$239 = "sfx-gem-01.mp3";
var original_filename$238 = "sfx-gem-02.mp3";
var original_filename$237 = "sfx-gem-03.mp3";
var original_filename$236 = "sfx-gem-04.mp3";
var original_filename$235 = "sfx-gem-05.mp3";
var original_filename$234 = "sfx-glass-01.mp3";
var original_filename$233 = "sfx-glass-02.mp3";
var original_filename$232 = "sfx-glass-03.mp3";
var original_filename$231 = "sfx-glass-04.mp3";
var original_filename$230 = "sfx-glass-05.mp3";
var original_filename$229 = "sfx-gong-01.mp3";
var original_filename$228 = "sfx-gong-02.mp3";
var original_filename$227 = "sfx-hammer-01.mp3";
var original_filename$226 = "sfx-hammer-02.mp3";
var original_filename$225 = "sfx-hatch-01.mp3";
var original_filename$224 = "sfx-hatch-02.mp3";
var original_filename$223 = "sfx-hatch-03.mp3";
var original_filename$222 = "sfx-key-01.mp3";
var original_filename$221 = "sfx-key-02.mp3";
var original_filename$220 = "sfx-key-03.mp3";
var original_filename$219 = "sfx-key-04.mp3";
var original_filename$218 = "sfx-key-05.mp3";
var original_filename$217 = "sfx-keyboard-01.mp3";
var original_filename$216 = "sfx-keyboard-02.mp3";
var original_filename$215 = "sfx-keyboard-03.mp3";
var original_filename$214 = "sfx-keys-01.mp3";
var original_filename$213 = "sfx-keys-02.mp3";
var original_filename$212 = "sfx-keys-03.mp3";
var original_filename$211 = "sfx-keys-04.mp3";
var original_filename$210 = "sfx-keys-05.mp3";
var original_filename$209 = "sfx-knock-01.mp3";
var original_filename$208 = "sfx-knock-02.mp3";
var original_filename$207 = "sfx-knock-03.mp3";
var original_filename$206 = "sfx-knock-04.mp3";
var original_filename$205 = "sfx-knock-05.mp3";
var original_filename$204 = "sfx-knock-06.mp3";
var original_filename$203 = "sfx-knock_glass-01.mp3";
var original_filename$202 = "sfx-knock_glass-02.mp3";
var original_filename$201 = "sfx-knock_glass-03.mp3";
var original_filename$200 = "sfx-knock_glass-04.mp3";
var original_filename$199 = "sfx-knock_glass-05.mp3";
var original_filename$198 = "sfx-knock_metal-01.mp3";
var original_filename$197 = "sfx-knock_metal-02.mp3";
var original_filename$196 = "sfx-knock_metal-03.mp3";
var original_filename$195 = "sfx-knock_metal-04.mp3";
var original_filename$194 = "sfx-knock_metal-05.mp3";
var original_filename$193 = "sfx-knock_metal-06.mp3";
var original_filename$192 = "sfx-knock_stone-01.mp3";
var original_filename$191 = "sfx-latch-01.mp3";
var original_filename$190 = "sfx-latch-02.mp3";
var original_filename$189 = "sfx-lever-01.mp3";
var original_filename$188 = "sfx-lever-02.mp3";
var original_filename$187 = "sfx-magic-01.mp3";
var original_filename$186 = "sfx-magic-02.mp3";
var original_filename$185 = "sfx-magic-03.mp3";
var original_filename$184 = "sfx-magic-04.mp3";
var original_filename$183 = "sfx-magic-05.mp3";
var original_filename$182 = "sfx-magnet-01.mp3";
var original_filename$181 = "sfx-magnet-02.mp3";
var original_filename$180 = "sfx-magnet-03.mp3";
var original_filename$179 = "sfx-mechanism_rattle-01.mp3";
var original_filename$178 = "sfx-meow-01.mp3";
var original_filename$177 = "sfx-meow-02.mp3";
var original_filename$176 = "sfx-metal_clunk-01.mp3";
var original_filename$175 = "sfx-metal_clunk-02.mp3";
var original_filename$174 = "sfx-metal_clunk-03.mp3";
var original_filename$173 = "sfx-motor-01.mp3";
var original_filename$172 = "sfx-motor-02.mp3";
var original_filename$171 = "sfx-motor-03.mp3";
var original_filename$170 = "sfx-motor-04.mp3";
var original_filename$169 = "sfx-motor-05.mp3";
var original_filename$168 = "sfx-mouse_click-01.mp3";
var original_filename$167 = "sfx-pages-01.mp3";
var original_filename$166 = "sfx-pages-02.mp3";
var original_filename$165 = "sfx-pages-03.mp3";
var original_filename$164 = "sfx-paper-01.mp3";
var original_filename$163 = "sfx-paper-02.mp3";
var original_filename$162 = "sfx-paper-03.mp3";
var original_filename$161 = "sfx-paper-04.mp3";
var original_filename$160 = "sfx-pebbles-01.mp3";
var original_filename$159 = "sfx-pebbles-02.mp3";
var original_filename$158 = "sfx-pebbles-03.mp3";
var original_filename$157 = "sfx-pebbles-04.mp3";
var original_filename$156 = "sfx-pebbles-05.mp3";
var original_filename$155 = "sfx-pencil-01.mp3";
var original_filename$154 = "sfx-pencil-02.mp3";
var original_filename$153 = "sfx-phone_ring-01.mp3";
var original_filename$152 = "sfx-phone_vibrate-01.mp3";
var original_filename$151 = "sfx-plastic-01.mp3";
var original_filename$150 = "sfx-plastic-02.mp3";
var original_filename$149 = "sfx-plastic-03.mp3";
var original_filename$148 = "sfx-pluck-01.mp3";
var original_filename$147 = "sfx-pluck-02.mp3";
var original_filename$146 = "sfx-plug-01.mp3";
var original_filename$145 = "sfx-plug-02.mp3";
var original_filename$144 = "sfx-pop-01.mp3";
var original_filename$143 = "sfx-pop-02.mp3";
var original_filename$142 = "sfx-pop-03.mp3";
var original_filename$141 = "sfx-pot-01.mp3";
var original_filename$140 = "sfx-pot-02.mp3";
var original_filename$139 = "sfx-pot-03.mp3";
var original_filename$138 = "sfx-pot-04.mp3";
var original_filename$137 = "sfx-pour_sand-01.mp3";
var original_filename$136 = "sfx-pour_sand-02.mp3";
var original_filename$135 = "sfx-pump-01.mp3";
var original_filename$134 = "sfx-pump-02.mp3";
var original_filename$133 = "sfx-radio_static-01.mp3";
var original_filename$132 = "sfx-radio_static-02.mp3";
var original_filename$131 = "sfx-record_player-01.mp3";
var original_filename$130 = "sfx-referee_whistle-01.mp3";
var original_filename$129 = "sfx-referee_whistle-02.mp3";
var original_filename$128 = "sfx-ring-01.mp3";
var original_filename$127 = "sfx-ring-02.mp3";
var original_filename$126 = "sfx-ring-03.mp3";
var original_filename$125 = "sfx-ring-04.mp3";
var original_filename$124 = "sfx-ring-05.mp3";
var original_filename$123 = "sfx-rolling-01.mp3";
var original_filename$122 = "sfx-run-01.mp3";
var original_filename$121 = "sfx-run-02.mp3";
var original_filename$120 = "sfx-saw-01.mp3";
var original_filename$119 = "sfx-scrape-01.mp3";
var original_filename$118 = "sfx-scrape-02.mp3";
var original_filename$117 = "sfx-scrape-03.mp3";
var original_filename$116 = "sfx-servo-01.mp3";
var original_filename$115 = "sfx-servo-02.mp3";
var original_filename$114 = "sfx-sheep-01.mp3";
var original_filename$113 = "sfx-sigh-01.mp3";
var original_filename$112 = "sfx-sigh-02.mp3";
var original_filename$111 = "sfx-skate_ice-01.mp3";
var original_filename$110 = "sfx-skate_ice-02.mp3";
var original_filename$109 = "sfx-spinner-01.mp3";
var original_filename$108 = "sfx-spinner-02.mp3";
var original_filename$107 = "sfx-splash-01.mp3";
var original_filename$106 = "sfx-splash-02.mp3";
var original_filename$105 = "sfx-splash-03.mp3";
var original_filename$104 = "sfx-splash-04.mp3";
var original_filename$103 = "sfx-splash-05.mp3";
var original_filename$102 = "sfx-spring-01.mp3";
var original_filename$101 = "sfx-spring-02.mp3";
var original_filename$100 = "sfx-spring-03.mp3";
var original_filename$99 = "sfx-spring-04.mp3";
var original_filename$98 = "sfx-spring-05.mp3";
var original_filename$97 = "sfx-squeak-01.mp3";
var original_filename$96 = "sfx-squeak-02.mp3";
var original_filename$95 = "sfx-steps-01.mp3";
var original_filename$94 = "sfx-steps-02.mp3";
var original_filename$93 = "sfx-steps-03.mp3";
var original_filename$92 = "sfx-steps-04.mp3";
var original_filename$91 = "sfx-steps-05.mp3";
var original_filename$90 = "sfx-steps-06.mp3";
var original_filename$89 = "sfx-steps_grass-01.mp3";
var original_filename$88 = "sfx-steps_grass-02.mp3";
var original_filename$87 = "sfx-steps_grass-03.mp3";
var original_filename$86 = "sfx-steps_ice-01.mp3";
var original_filename$85 = "sfx-steps_ice-02.mp3";
var original_filename$84 = "sfx-steps_ice-03.mp3";
var original_filename$83 = "sfx-steps_ice-04.mp3";
var original_filename$82 = "sfx-steps_leaves-01.mp3";
var original_filename$81 = "sfx-steps_leaves-02.mp3";
var original_filename$80 = "sfx-steps_sand-01.mp3";
var original_filename$79 = "sfx-steps_sand-02.mp3";
var original_filename$78 = "sfx-steps_sand-03.mp3";
var original_filename$77 = "sfx-steps_sand-04.mp3";
var original_filename$76 = "sfx-steps_sand-05.mp3";
var original_filename$75 = "sfx-steps_snow-01.mp3";
var original_filename$74 = "sfx-steps_snow-02.mp3";
var original_filename$73 = "sfx-steps_snow-03.mp3";
var original_filename$72 = "sfx-steps_snow-04.mp3";
var original_filename$71 = "sfx-steps_stone-01.mp3";
var original_filename$70 = "sfx-steps_stone-02.mp3";
var original_filename$69 = "sfx-steps_stone-03.mp3";
var original_filename$68 = "sfx-steps_stone-04.mp3";
var original_filename$67 = "sfx-steps_stone-05.mp3";
var original_filename$66 = "sfx-steps_wet-01.mp3";
var original_filename$65 = "sfx-steps_wet-02.mp3";
var original_filename$64 = "sfx-steps_wet-03.mp3";
var original_filename$63 = "sfx-steps_wood-01.mp3";
var original_filename$62 = "sfx-steps_wood-02.mp3";
var original_filename$61 = "sfx-switch-01.mp3";
var original_filename$60 = "sfx-switch-02.mp3";
var original_filename$59 = "sfx-switch-03.mp3";
var original_filename$58 = "sfx-switch-04.mp3";
var original_filename$57 = "sfx-switch-05.mp3";
var original_filename$56 = "sfx-tap_water-01.mp3";
var original_filename$55 = "sfx-tap_water-02.mp3";
var original_filename$54 = "sfx-tap_water-03.mp3";
var original_filename$53 = "sfx-terminal-01.mp3";
var original_filename$52 = "sfx-terminal-02.mp3";
var original_filename$51 = "sfx-terminal-03.mp3";
var original_filename$50 = "sfx-terminal-04.mp3";
var original_filename$49 = "sfx-thud-01.mp3";
var original_filename$48 = "sfx-thud-02.mp3";
var original_filename$47 = "sfx-thud-03.mp3";
var original_filename$46 = "sfx-thud-04.mp3";
var original_filename$45 = "sfx-thud-05.mp3";
var original_filename$44 = "sfx-thunder-01.mp3";
var original_filename$43 = "sfx-tools-01.mp3";
var original_filename$42 = "sfx-tools-02.mp3";
var original_filename$41 = "sfx-tools-03.mp3";
var original_filename$40 = "sfx-tools-04.mp3";
var original_filename$39 = "sfx-tools-05.mp3";
var original_filename$38 = "sfx-tree_creak-01.mp3";
var original_filename$37 = "sfx-typewriter-01.mp3";
var original_filename$36 = "sfx-velcro-01.mp3";
var original_filename$35 = "sfx-velcro-02.mp3";
var original_filename$34 = "sfx-velcro-03.mp3";
var original_filename$33 = "sfx-water-01.mp3";
var original_filename$32 = "sfx-water-02.mp3";
var original_filename$31 = "sfx-water-03.mp3";
var original_filename$30 = "sfx-water-04.mp3";
var original_filename$29 = "sfx-water-05.mp3";
var original_filename$28 = "sfx-water_lap-01.mp3";
var original_filename$27 = "sfx-water_lap-02.mp3";
var original_filename$26 = "sfx-whistle-01.mp3";
var original_filename$25 = "sfx-whoosh-01.mp3";
var original_filename$24 = "sfx-whoosh-02.mp3";
var original_filename$23 = "sfx-whoosh-03.mp3";
var original_filename$22 = "sfx-whoosh-04.mp3";
var original_filename$21 = "sfx-zipper-01.mp3";
var sphere_click_asset_default = {
	version: 1,
	asset_id: "c90540a4-2402-4b7f-a889-10d495c5895b",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/c90540a4-2402-4b7f-a889-10d495c5895b/sphere-click.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/c90540a4-2402-4b7f-a889-10d495c5895b/sphere-click.mp3",
	original_filename: "sphere-click.mp3",
	size: 9866,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T10:25:18Z"
};
var sphere_wind_asset_default = {
	version: 1,
	asset_id: "101a889d-2d32-4329-862d-16e0539c1a64",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/101a889d-2d32-4329-862d-16e0539c1a64/sphere-wind.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/101a889d-2d32-4329-862d-16e0539c1a64/sphere-wind.mp3",
	original_filename: "sphere-wind.mp3",
	size: 65036,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T10:25:15Z"
};
var sphere_water_asset_default = {
	version: 1,
	asset_id: "c5f2dcca-baff-4b7e-babf-fd924ce7ba86",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/c5f2dcca-baff-4b7e-babf-fd924ce7ba86/sphere-water.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/c5f2dcca-baff-4b7e-babf-fd924ce7ba86/sphere-water.mp3",
	original_filename: "sphere-water.mp3",
	size: 65036,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T10:25:12Z"
};
var sphere_steps_asset_default = {
	version: 1,
	asset_id: "df006fd8-8a82-44cc-8864-7aead6c591b8",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/df006fd8-8a82-44cc-8864-7aead6c591b8/sphere-steps.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/df006fd8-8a82-44cc-8864-7aead6c591b8/sphere-steps.mp3",
	original_filename: "sphere-steps.mp3",
	size: 45810,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T10:25:22Z"
};
var sphere_door_asset_default = {
	version: 1,
	asset_id: "d65be470-577b-4d6d-a80a-60f5a3ea1517",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/d65be470-577b-4d6d-a80a-60f5a3ea1517/sphere-door.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/d65be470-577b-4d6d-a80a-60f5a3ea1517/sphere-door.mp3",
	original_filename: "sphere-door.mp3",
	size: 61902,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:11:12Z"
};
var sphere_pages_asset_default = {
	version: 1,
	asset_id: "828a1a38-d20b-459e-8172-d2b06a6ee0f3",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/828a1a38-d20b-459e-8172-d2b06a6ee0f3/sphere-pages.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/828a1a38-d20b-459e-8172-d2b06a6ee0f3/sphere-pages.mp3",
	original_filename: "sphere-pages.mp3",
	size: 53124,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:11:15Z"
};
var sphere_purr_asset_default = {
	version: 1,
	asset_id: "8e415097-fcf6-4da2-a7cf-61a4d98b387f",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/8e415097-fcf6-4da2-a7cf-61a4d98b387f/sphere-purr.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/8e415097-fcf6-4da2-a7cf-61a4d98b387f/sphere-purr.mp3",
	original_filename: "sphere-purr.mp3",
	size: 2969,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:11:18Z"
};
var sphere_twig_asset_default = {
	version: 1,
	asset_id: "8563f9a1-9502-491c-8664-f4d3ee08266d",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/8563f9a1-9502-491c-8664-f4d3ee08266d/sphere-twig.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/8563f9a1-9502-491c-8664-f4d3ee08266d/sphere-twig.mp3",
	original_filename: "sphere-twig.mp3",
	size: 27211,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:11:21Z"
};
var sphere_clock_asset_default = {
	version: 1,
	asset_id: "4d4ed261-f6d2-4065-aa97-8fadd556312e",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/4d4ed261-f6d2-4065-aa97-8fadd556312e/sphere-clock.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/4d4ed261-f6d2-4065-aa97-8fadd556312e/sphere-clock.mp3",
	original_filename: "sphere-clock.mp3",
	size: 61902,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:11:07Z"
};
var sphere_cloth_asset_default = {
	version: 1,
	asset_id: "41dd33a4-e4c8-489c-a88a-c9b904070c92",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/41dd33a4-e4c8-489c-a88a-c9b904070c92/sphere-cloth.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/41dd33a4-e4c8-489c-a88a-c9b904070c92/sphere-cloth.mp3",
	original_filename: "sphere-cloth.mp3",
	size: 61902,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:11:10Z"
};
var sphere_splash_asset_default = {
	version: 1,
	asset_id: "e613c86d-fc05-4a96-9721-6b46443bf332",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/e613c86d-fc05-4a96-9721-6b46443bf332/sphere-splash.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/e613c86d-fc05-4a96-9721-6b46443bf332/sphere-splash.mp3",
	original_filename: "sphere-splash.mp3",
	size: 23031,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:14:05Z"
};
var sphere_rain_asset_default = {
	version: 1,
	asset_id: "727d0fd5-e243-47a8-984b-c5eb7210ccca",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/727d0fd5-e243-47a8-984b-c5eb7210ccca/sphere-rain.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/727d0fd5-e243-47a8-984b-c5eb7210ccca/sphere-rain.mp3",
	original_filename: "sphere-rain.mp3",
	size: 61902,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:14:08Z"
};
var sphere_birds_asset_default = {
	version: 1,
	asset_id: "2a6efeb9-a934-4381-9cbe-731ead4c8018",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/2a6efeb9-a934-4381-9cbe-731ead4c8018/sphere-birds.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/2a6efeb9-a934-4381-9cbe-731ead4c8018/sphere-birds.mp3",
	original_filename: "sphere-birds.mp3",
	size: 44765,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:14:10Z"
};
var sphere_fire_asset_default = {
	version: 1,
	asset_id: "a0c5ec2c-eff3-4372-86ae-c8f853ab44fc",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/a0c5ec2c-eff3-4372-86ae-c8f853ab44fc/sphere-fire.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/a0c5ec2c-eff3-4372-86ae-c8f853ab44fc/sphere-fire.mp3",
	original_filename: "sphere-fire.mp3",
	size: 58558,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:15:10Z"
};
var sphere_wings_asset_default = {
	version: 1,
	asset_id: "57257f8b-23a6-48a6-a1be-26312646ea9b",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/57257f8b-23a6-48a6-a1be-26312646ea9b/sphere-wings.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/57257f8b-23a6-48a6-a1be-26312646ea9b/sphere-wings.mp3",
	original_filename: "sphere-wings.mp3",
	size: 43093,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:15:13Z"
};
var sphere_bell_asset_default = {
	version: 1,
	asset_id: "a6681966-380d-472f-bdad-cf34a8bc7182",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/a6681966-380d-472f-bdad-cf34a8bc7182/sphere-bell.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/a6681966-380d-472f-bdad-cf34a8bc7182/sphere-bell.mp3",
	original_filename: "sphere-bell.mp3",
	size: 61902,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:15:15Z"
};
var sphere_sparkle_asset_default = {
	version: 1,
	asset_id: "7964ef47-1be8-4058-93dc-a81ee3efe83b",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/7964ef47-1be8-4058-93dc-a81ee3efe83b/sphere-sparkle.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/7964ef47-1be8-4058-93dc-a81ee3efe83b/sphere-sparkle.mp3",
	original_filename: "sphere-sparkle.mp3",
	size: 61902,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:15:18Z"
};
var sphere_owl_asset_default = {
	version: 1,
	asset_id: "eb90b966-1e8d-418a-a491-5db817382130",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/eb90b966-1e8d-418a-a491-5db817382130/sphere-owl.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/eb90b966-1e8d-418a-a491-5db817382130/sphere-owl.mp3",
	original_filename: "sphere-owl.mp3",
	size: 61934,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:15:20Z"
};
var sphere_knock_asset_default = {
	version: 1,
	asset_id: "8a456c3d-8cf7-4b20-8d37-3618597d6b26",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/8a456c3d-8cf7-4b20-8d37-3618597d6b26/sphere-knock.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/8a456c3d-8cf7-4b20-8d37-3618597d6b26/sphere-knock.mp3",
	original_filename: "sphere-knock.mp3",
	size: 15537,
	content_type: "audio/mpeg",
	created_at: "2026-11-25T12:15:56Z"
};
var pointers = /* #__PURE__ */ Object.assign({
	"../assets/sounds/amb-engine-60.asset.json": original_filename$362,
	"../assets/sounds/amb-forest-140.asset.json": original_filename$361,
	"../assets/sounds/amb-garden-120.asset.json": original_filename$360,
	"../assets/sounds/amb-night-100.asset.json": original_filename$359,
	"../assets/sounds/amb-rain_shelter-60.asset.json": original_filename$358,
	"../assets/sounds/amb-riverbank-120.asset.json": original_filename$357,
	"../assets/sounds/amb-sea-160.asset.json": original_filename$356,
	"../assets/sounds/amb-space_station-60.asset.json": original_filename$355,
	"../assets/sounds/amb-stream-65.asset.json": original_filename$354,
	"../assets/sounds/amb-street-83.asset.json": original_filename$353,
	"../assets/sounds/amb-summer_field-120.asset.json": original_filename$352,
	"../assets/sounds/amb-underwater-120.asset.json": original_filename$351,
	"../assets/sounds/amb-ventilation-120.asset.json": original_filename$350,
	"../assets/sounds/amb-wind-140.asset.json": original_filename$349,
	"../assets/sounds/amb-workshop-60.asset.json": original_filename$348,
	"../assets/sounds/sfx-air_hiss-01.asset.json": original_filename$347,
	"../assets/sounds/sfx-air_hiss-02.asset.json": original_filename$346,
	"../assets/sounds/sfx-bag-01.asset.json": original_filename$345,
	"../assets/sounds/sfx-bag-02.asset.json": original_filename$344,
	"../assets/sounds/sfx-bag-03.asset.json": original_filename$343,
	"../assets/sounds/sfx-bag-04.asset.json": original_filename$342,
	"../assets/sounds/sfx-bag-05.asset.json": original_filename$341,
	"../assets/sounds/sfx-bark-01.asset.json": original_filename$340,
	"../assets/sounds/sfx-bark-02.asset.json": original_filename$339,
	"../assets/sounds/sfx-beads-01.asset.json": original_filename$338,
	"../assets/sounds/sfx-beep_electronic-01.asset.json": original_filename$337,
	"../assets/sounds/sfx-beep_electronic-02.asset.json": original_filename$336,
	"../assets/sounds/sfx-beep_electronic-03.asset.json": original_filename$335,
	"../assets/sounds/sfx-bell-01.asset.json": original_filename$334,
	"../assets/sounds/sfx-bell-02.asset.json": original_filename$333,
	"../assets/sounds/sfx-bell-03.asset.json": original_filename$332,
	"../assets/sounds/sfx-bike_bell-01.asset.json": original_filename$331,
	"../assets/sounds/sfx-bike_horn-01.asset.json": original_filename$330,
	"../assets/sounds/sfx-bike_spokes-01.asset.json": original_filename$329,
	"../assets/sounds/sfx-boil-01.asset.json": original_filename$328,
	"../assets/sounds/sfx-book-01.asset.json": original_filename$327,
	"../assets/sounds/sfx-book-02.asset.json": original_filename$326,
	"../assets/sounds/sfx-book-03.asset.json": original_filename$325,
	"../assets/sounds/sfx-book-04.asset.json": original_filename$324,
	"../assets/sounds/sfx-bottle-01.asset.json": original_filename$323,
	"../assets/sounds/sfx-bubbles-01.asset.json": original_filename$322,
	"../assets/sounds/sfx-bubbles-02.asset.json": original_filename$321,
	"../assets/sounds/sfx-bubbles-03.asset.json": original_filename$320,
	"../assets/sounds/sfx-bubbles-04.asset.json": original_filename$319,
	"../assets/sounds/sfx-bubbles-05.asset.json": original_filename$318,
	"../assets/sounds/sfx-button_push-01.asset.json": original_filename$317,
	"../assets/sounds/sfx-button_push-02.asset.json": original_filename$316,
	"../assets/sounds/sfx-buzz-01.asset.json": original_filename$315,
	"../assets/sounds/sfx-buzz-02.asset.json": original_filename$314,
	"../assets/sounds/sfx-camera-01.asset.json": original_filename$313,
	"../assets/sounds/sfx-camera-02.asset.json": original_filename$312,
	"../assets/sounds/sfx-camera-03.asset.json": original_filename$311,
	"../assets/sounds/sfx-car_motor-01.asset.json": original_filename$310,
	"../assets/sounds/sfx-chain-01.asset.json": original_filename$309,
	"../assets/sounds/sfx-chain-02.asset.json": original_filename$308,
	"../assets/sounds/sfx-chain-03.asset.json": original_filename$307,
	"../assets/sounds/sfx-cicada-01.asset.json": original_filename$306,
	"../assets/sounds/sfx-cicada-02.asset.json": original_filename$305,
	"../assets/sounds/sfx-clap-01.asset.json": original_filename$304,
	"../assets/sounds/sfx-clip-01.asset.json": original_filename$303,
	"../assets/sounds/sfx-clip-02.asset.json": original_filename$302,
	"../assets/sounds/sfx-clip-03.asset.json": original_filename$301,
	"../assets/sounds/sfx-clock_wind-01.asset.json": original_filename$300,
	"../assets/sounds/sfx-clock_wind-02.asset.json": original_filename$299,
	"../assets/sounds/sfx-clock_wind-03.asset.json": original_filename$298,
	"../assets/sounds/sfx-cloth-01.asset.json": original_filename$297,
	"../assets/sounds/sfx-cloth-02.asset.json": original_filename$296,
	"../assets/sounds/sfx-cloth_heavy-01.asset.json": original_filename$295,
	"../assets/sounds/sfx-coins-01.asset.json": original_filename$294,
	"../assets/sounds/sfx-coins-02.asset.json": original_filename$293,
	"../assets/sounds/sfx-coins-03.asset.json": original_filename$292,
	"../assets/sounds/sfx-coins-04.asset.json": original_filename$291,
	"../assets/sounds/sfx-coins-05.asset.json": original_filename$290,
	"../assets/sounds/sfx-crack-01.asset.json": original_filename$289,
	"../assets/sounds/sfx-crack-02.asset.json": original_filename$288,
	"../assets/sounds/sfx-crack-03.asset.json": original_filename$287,
	"../assets/sounds/sfx-creak-01.asset.json": original_filename$286,
	"../assets/sounds/sfx-creak-02.asset.json": original_filename$285,
	"../assets/sounds/sfx-creak-03.asset.json": original_filename$284,
	"../assets/sounds/sfx-creak-04.asset.json": original_filename$283,
	"../assets/sounds/sfx-creak-05.asset.json": original_filename$282,
	"../assets/sounds/sfx-cricket-01.asset.json": original_filename$281,
	"../assets/sounds/sfx-crow-01.asset.json": original_filename$280,
	"../assets/sounds/sfx-crumple-01.asset.json": original_filename$279,
	"../assets/sounds/sfx-crumple-02.asset.json": original_filename$278,
	"../assets/sounds/sfx-cutting_board-01.asset.json": original_filename$277,
	"../assets/sounds/sfx-dishes-01.asset.json": original_filename$276,
	"../assets/sounds/sfx-dishes-02.asset.json": original_filename$275,
	"../assets/sounds/sfx-dishes-03.asset.json": original_filename$274,
	"../assets/sounds/sfx-door_close-01.asset.json": original_filename$273,
	"../assets/sounds/sfx-door_close-02.asset.json": original_filename$272,
	"../assets/sounds/sfx-door_close-03.asset.json": original_filename$271,
	"../assets/sounds/sfx-door_close-04.asset.json": original_filename$270,
	"../assets/sounds/sfx-door_close-05.asset.json": original_filename$269,
	"../assets/sounds/sfx-door_open-01.asset.json": original_filename$268,
	"../assets/sounds/sfx-door_open-02.asset.json": original_filename$267,
	"../assets/sounds/sfx-drip-01.asset.json": original_filename$266,
	"../assets/sounds/sfx-drip-02.asset.json": original_filename$265,
	"../assets/sounds/sfx-drip-03.asset.json": original_filename$264,
	"../assets/sounds/sfx-drip-04.asset.json": original_filename$263,
	"../assets/sounds/sfx-drip-05.asset.json": original_filename$262,
	"../assets/sounds/sfx-drop_metal-01.asset.json": original_filename$261,
	"../assets/sounds/sfx-drop_metal-02.asset.json": original_filename$260,
	"../assets/sounds/sfx-drop_metal-03.asset.json": original_filename$259,
	"../assets/sounds/sfx-drop_metal-04.asset.json": original_filename$258,
	"../assets/sounds/sfx-drop_metal-05.asset.json": original_filename$257,
	"../assets/sounds/sfx-drop_wood-01.asset.json": original_filename$256,
	"../assets/sounds/sfx-drop_wood-02.asset.json": original_filename$255,
	"../assets/sounds/sfx-drop_wood-03.asset.json": original_filename$254,
	"../assets/sounds/sfx-drop_wood-04.asset.json": original_filename$253,
	"../assets/sounds/sfx-drop_wood-05.asset.json": original_filename$252,
	"../assets/sounds/sfx-drum-01.asset.json": original_filename$251,
	"../assets/sounds/sfx-drum-02.asset.json": original_filename$250,
	"../assets/sounds/sfx-drum-03.asset.json": original_filename$249,
	"../assets/sounds/sfx-finger_snap-01.asset.json": original_filename$248,
	"../assets/sounds/sfx-flap_sail-01.asset.json": original_filename$247,
	"../assets/sounds/sfx-flap_sail-02.asset.json": original_filename$246,
	"../assets/sounds/sfx-frog-01.asset.json": original_filename$245,
	"../assets/sounds/sfx-frog-02.asset.json": original_filename$244,
	"../assets/sounds/sfx-frog-03.asset.json": original_filename$243,
	"../assets/sounds/sfx-frog-04.asset.json": original_filename$242,
	"../assets/sounds/sfx-gears-01.asset.json": original_filename$241,
	"../assets/sounds/sfx-gears-02.asset.json": original_filename$240,
	"../assets/sounds/sfx-gem-01.asset.json": original_filename$239,
	"../assets/sounds/sfx-gem-02.asset.json": original_filename$238,
	"../assets/sounds/sfx-gem-03.asset.json": original_filename$237,
	"../assets/sounds/sfx-gem-04.asset.json": original_filename$236,
	"../assets/sounds/sfx-gem-05.asset.json": original_filename$235,
	"../assets/sounds/sfx-glass-01.asset.json": original_filename$234,
	"../assets/sounds/sfx-glass-02.asset.json": original_filename$233,
	"../assets/sounds/sfx-glass-03.asset.json": original_filename$232,
	"../assets/sounds/sfx-glass-04.asset.json": original_filename$231,
	"../assets/sounds/sfx-glass-05.asset.json": original_filename$230,
	"../assets/sounds/sfx-gong-01.asset.json": original_filename$229,
	"../assets/sounds/sfx-gong-02.asset.json": original_filename$228,
	"../assets/sounds/sfx-hammer-01.asset.json": original_filename$227,
	"../assets/sounds/sfx-hammer-02.asset.json": original_filename$226,
	"../assets/sounds/sfx-hatch-01.asset.json": original_filename$225,
	"../assets/sounds/sfx-hatch-02.asset.json": original_filename$224,
	"../assets/sounds/sfx-hatch-03.asset.json": original_filename$223,
	"../assets/sounds/sfx-key-01.asset.json": original_filename$222,
	"../assets/sounds/sfx-key-02.asset.json": original_filename$221,
	"../assets/sounds/sfx-key-03.asset.json": original_filename$220,
	"../assets/sounds/sfx-key-04.asset.json": original_filename$219,
	"../assets/sounds/sfx-key-05.asset.json": original_filename$218,
	"../assets/sounds/sfx-keyboard-01.asset.json": original_filename$217,
	"../assets/sounds/sfx-keyboard-02.asset.json": original_filename$216,
	"../assets/sounds/sfx-keyboard-03.asset.json": original_filename$215,
	"../assets/sounds/sfx-keys-01.asset.json": original_filename$214,
	"../assets/sounds/sfx-keys-02.asset.json": original_filename$213,
	"../assets/sounds/sfx-keys-03.asset.json": original_filename$212,
	"../assets/sounds/sfx-keys-04.asset.json": original_filename$211,
	"../assets/sounds/sfx-keys-05.asset.json": original_filename$210,
	"../assets/sounds/sfx-knock-01.asset.json": original_filename$209,
	"../assets/sounds/sfx-knock-02.asset.json": original_filename$208,
	"../assets/sounds/sfx-knock-03.asset.json": original_filename$207,
	"../assets/sounds/sfx-knock-04.asset.json": original_filename$206,
	"../assets/sounds/sfx-knock-05.asset.json": original_filename$205,
	"../assets/sounds/sfx-knock-06.asset.json": original_filename$204,
	"../assets/sounds/sfx-knock_glass-01.asset.json": original_filename$203,
	"../assets/sounds/sfx-knock_glass-02.asset.json": original_filename$202,
	"../assets/sounds/sfx-knock_glass-03.asset.json": original_filename$201,
	"../assets/sounds/sfx-knock_glass-04.asset.json": original_filename$200,
	"../assets/sounds/sfx-knock_glass-05.asset.json": original_filename$199,
	"../assets/sounds/sfx-knock_metal-01.asset.json": original_filename$198,
	"../assets/sounds/sfx-knock_metal-02.asset.json": original_filename$197,
	"../assets/sounds/sfx-knock_metal-03.asset.json": original_filename$196,
	"../assets/sounds/sfx-knock_metal-04.asset.json": original_filename$195,
	"../assets/sounds/sfx-knock_metal-05.asset.json": original_filename$194,
	"../assets/sounds/sfx-knock_metal-06.asset.json": original_filename$193,
	"../assets/sounds/sfx-knock_stone-01.asset.json": original_filename$192,
	"../assets/sounds/sfx-latch-01.asset.json": original_filename$191,
	"../assets/sounds/sfx-latch-02.asset.json": original_filename$190,
	"../assets/sounds/sfx-lever-01.asset.json": original_filename$189,
	"../assets/sounds/sfx-lever-02.asset.json": original_filename$188,
	"../assets/sounds/sfx-magic-01.asset.json": original_filename$187,
	"../assets/sounds/sfx-magic-02.asset.json": original_filename$186,
	"../assets/sounds/sfx-magic-03.asset.json": original_filename$185,
	"../assets/sounds/sfx-magic-04.asset.json": original_filename$184,
	"../assets/sounds/sfx-magic-05.asset.json": original_filename$183,
	"../assets/sounds/sfx-magnet-01.asset.json": original_filename$182,
	"../assets/sounds/sfx-magnet-02.asset.json": original_filename$181,
	"../assets/sounds/sfx-magnet-03.asset.json": original_filename$180,
	"../assets/sounds/sfx-mechanism_rattle-01.asset.json": original_filename$179,
	"../assets/sounds/sfx-meow-01.asset.json": original_filename$178,
	"../assets/sounds/sfx-meow-02.asset.json": original_filename$177,
	"../assets/sounds/sfx-metal_clunk-01.asset.json": original_filename$176,
	"../assets/sounds/sfx-metal_clunk-02.asset.json": original_filename$175,
	"../assets/sounds/sfx-metal_clunk-03.asset.json": original_filename$174,
	"../assets/sounds/sfx-motor-01.asset.json": original_filename$173,
	"../assets/sounds/sfx-motor-02.asset.json": original_filename$172,
	"../assets/sounds/sfx-motor-03.asset.json": original_filename$171,
	"../assets/sounds/sfx-motor-04.asset.json": original_filename$170,
	"../assets/sounds/sfx-motor-05.asset.json": original_filename$169,
	"../assets/sounds/sfx-mouse_click-01.asset.json": original_filename$168,
	"../assets/sounds/sfx-pages-01.asset.json": original_filename$167,
	"../assets/sounds/sfx-pages-02.asset.json": original_filename$166,
	"../assets/sounds/sfx-pages-03.asset.json": original_filename$165,
	"../assets/sounds/sfx-paper-01.asset.json": original_filename$164,
	"../assets/sounds/sfx-paper-02.asset.json": original_filename$163,
	"../assets/sounds/sfx-paper-03.asset.json": original_filename$162,
	"../assets/sounds/sfx-paper-04.asset.json": original_filename$161,
	"../assets/sounds/sfx-pebbles-01.asset.json": original_filename$160,
	"../assets/sounds/sfx-pebbles-02.asset.json": original_filename$159,
	"../assets/sounds/sfx-pebbles-03.asset.json": original_filename$158,
	"../assets/sounds/sfx-pebbles-04.asset.json": original_filename$157,
	"../assets/sounds/sfx-pebbles-05.asset.json": original_filename$156,
	"../assets/sounds/sfx-pencil-01.asset.json": original_filename$155,
	"../assets/sounds/sfx-pencil-02.asset.json": original_filename$154,
	"../assets/sounds/sfx-phone_ring-01.asset.json": original_filename$153,
	"../assets/sounds/sfx-phone_vibrate-01.asset.json": original_filename$152,
	"../assets/sounds/sfx-plastic-01.asset.json": original_filename$151,
	"../assets/sounds/sfx-plastic-02.asset.json": original_filename$150,
	"../assets/sounds/sfx-plastic-03.asset.json": original_filename$149,
	"../assets/sounds/sfx-pluck-01.asset.json": original_filename$148,
	"../assets/sounds/sfx-pluck-02.asset.json": original_filename$147,
	"../assets/sounds/sfx-plug-01.asset.json": original_filename$146,
	"../assets/sounds/sfx-plug-02.asset.json": original_filename$145,
	"../assets/sounds/sfx-pop-01.asset.json": original_filename$144,
	"../assets/sounds/sfx-pop-02.asset.json": original_filename$143,
	"../assets/sounds/sfx-pop-03.asset.json": original_filename$142,
	"../assets/sounds/sfx-pot-01.asset.json": original_filename$141,
	"../assets/sounds/sfx-pot-02.asset.json": original_filename$140,
	"../assets/sounds/sfx-pot-03.asset.json": original_filename$139,
	"../assets/sounds/sfx-pot-04.asset.json": original_filename$138,
	"../assets/sounds/sfx-pour_sand-01.asset.json": original_filename$137,
	"../assets/sounds/sfx-pour_sand-02.asset.json": original_filename$136,
	"../assets/sounds/sfx-pump-01.asset.json": original_filename$135,
	"../assets/sounds/sfx-pump-02.asset.json": original_filename$134,
	"../assets/sounds/sfx-radio_static-01.asset.json": original_filename$133,
	"../assets/sounds/sfx-radio_static-02.asset.json": original_filename$132,
	"../assets/sounds/sfx-record_player-01.asset.json": original_filename$131,
	"../assets/sounds/sfx-referee_whistle-01.asset.json": original_filename$130,
	"../assets/sounds/sfx-referee_whistle-02.asset.json": original_filename$129,
	"../assets/sounds/sfx-ring-01.asset.json": original_filename$128,
	"../assets/sounds/sfx-ring-02.asset.json": original_filename$127,
	"../assets/sounds/sfx-ring-03.asset.json": original_filename$126,
	"../assets/sounds/sfx-ring-04.asset.json": original_filename$125,
	"../assets/sounds/sfx-ring-05.asset.json": original_filename$124,
	"../assets/sounds/sfx-rolling-01.asset.json": original_filename$123,
	"../assets/sounds/sfx-run-01.asset.json": original_filename$122,
	"../assets/sounds/sfx-run-02.asset.json": original_filename$121,
	"../assets/sounds/sfx-saw-01.asset.json": original_filename$120,
	"../assets/sounds/sfx-scrape-01.asset.json": original_filename$119,
	"../assets/sounds/sfx-scrape-02.asset.json": original_filename$118,
	"../assets/sounds/sfx-scrape-03.asset.json": original_filename$117,
	"../assets/sounds/sfx-servo-01.asset.json": original_filename$116,
	"../assets/sounds/sfx-servo-02.asset.json": original_filename$115,
	"../assets/sounds/sfx-sheep-01.asset.json": original_filename$114,
	"../assets/sounds/sfx-sigh-01.asset.json": original_filename$113,
	"../assets/sounds/sfx-sigh-02.asset.json": original_filename$112,
	"../assets/sounds/sfx-skate_ice-01.asset.json": original_filename$111,
	"../assets/sounds/sfx-skate_ice-02.asset.json": original_filename$110,
	"../assets/sounds/sfx-spinner-01.asset.json": original_filename$109,
	"../assets/sounds/sfx-spinner-02.asset.json": original_filename$108,
	"../assets/sounds/sfx-splash-01.asset.json": original_filename$107,
	"../assets/sounds/sfx-splash-02.asset.json": original_filename$106,
	"../assets/sounds/sfx-splash-03.asset.json": original_filename$105,
	"../assets/sounds/sfx-splash-04.asset.json": original_filename$104,
	"../assets/sounds/sfx-splash-05.asset.json": original_filename$103,
	"../assets/sounds/sfx-spring-01.asset.json": original_filename$102,
	"../assets/sounds/sfx-spring-02.asset.json": original_filename$101,
	"../assets/sounds/sfx-spring-03.asset.json": original_filename$100,
	"../assets/sounds/sfx-spring-04.asset.json": original_filename$99,
	"../assets/sounds/sfx-spring-05.asset.json": original_filename$98,
	"../assets/sounds/sfx-squeak-01.asset.json": original_filename$97,
	"../assets/sounds/sfx-squeak-02.asset.json": original_filename$96,
	"../assets/sounds/sfx-steps-01.asset.json": original_filename$95,
	"../assets/sounds/sfx-steps-02.asset.json": original_filename$94,
	"../assets/sounds/sfx-steps-03.asset.json": original_filename$93,
	"../assets/sounds/sfx-steps-04.asset.json": original_filename$92,
	"../assets/sounds/sfx-steps-05.asset.json": original_filename$91,
	"../assets/sounds/sfx-steps-06.asset.json": original_filename$90,
	"../assets/sounds/sfx-steps_grass-01.asset.json": original_filename$89,
	"../assets/sounds/sfx-steps_grass-02.asset.json": original_filename$88,
	"../assets/sounds/sfx-steps_grass-03.asset.json": original_filename$87,
	"../assets/sounds/sfx-steps_ice-01.asset.json": original_filename$86,
	"../assets/sounds/sfx-steps_ice-02.asset.json": original_filename$85,
	"../assets/sounds/sfx-steps_ice-03.asset.json": original_filename$84,
	"../assets/sounds/sfx-steps_ice-04.asset.json": original_filename$83,
	"../assets/sounds/sfx-steps_leaves-01.asset.json": original_filename$82,
	"../assets/sounds/sfx-steps_leaves-02.asset.json": original_filename$81,
	"../assets/sounds/sfx-steps_sand-01.asset.json": original_filename$80,
	"../assets/sounds/sfx-steps_sand-02.asset.json": original_filename$79,
	"../assets/sounds/sfx-steps_sand-03.asset.json": original_filename$78,
	"../assets/sounds/sfx-steps_sand-04.asset.json": original_filename$77,
	"../assets/sounds/sfx-steps_sand-05.asset.json": original_filename$76,
	"../assets/sounds/sfx-steps_snow-01.asset.json": original_filename$75,
	"../assets/sounds/sfx-steps_snow-02.asset.json": original_filename$74,
	"../assets/sounds/sfx-steps_snow-03.asset.json": original_filename$73,
	"../assets/sounds/sfx-steps_snow-04.asset.json": original_filename$72,
	"../assets/sounds/sfx-steps_stone-01.asset.json": original_filename$71,
	"../assets/sounds/sfx-steps_stone-02.asset.json": original_filename$70,
	"../assets/sounds/sfx-steps_stone-03.asset.json": original_filename$69,
	"../assets/sounds/sfx-steps_stone-04.asset.json": original_filename$68,
	"../assets/sounds/sfx-steps_stone-05.asset.json": original_filename$67,
	"../assets/sounds/sfx-steps_wet-01.asset.json": original_filename$66,
	"../assets/sounds/sfx-steps_wet-02.asset.json": original_filename$65,
	"../assets/sounds/sfx-steps_wet-03.asset.json": original_filename$64,
	"../assets/sounds/sfx-steps_wood-01.asset.json": original_filename$63,
	"../assets/sounds/sfx-steps_wood-02.asset.json": original_filename$62,
	"../assets/sounds/sfx-switch-01.asset.json": original_filename$61,
	"../assets/sounds/sfx-switch-02.asset.json": original_filename$60,
	"../assets/sounds/sfx-switch-03.asset.json": original_filename$59,
	"../assets/sounds/sfx-switch-04.asset.json": original_filename$58,
	"../assets/sounds/sfx-switch-05.asset.json": original_filename$57,
	"../assets/sounds/sfx-tap_water-01.asset.json": original_filename$56,
	"../assets/sounds/sfx-tap_water-02.asset.json": original_filename$55,
	"../assets/sounds/sfx-tap_water-03.asset.json": original_filename$54,
	"../assets/sounds/sfx-terminal-01.asset.json": original_filename$53,
	"../assets/sounds/sfx-terminal-02.asset.json": original_filename$52,
	"../assets/sounds/sfx-terminal-03.asset.json": original_filename$51,
	"../assets/sounds/sfx-terminal-04.asset.json": original_filename$50,
	"../assets/sounds/sfx-thud-01.asset.json": original_filename$49,
	"../assets/sounds/sfx-thud-02.asset.json": original_filename$48,
	"../assets/sounds/sfx-thud-03.asset.json": original_filename$47,
	"../assets/sounds/sfx-thud-04.asset.json": original_filename$46,
	"../assets/sounds/sfx-thud-05.asset.json": original_filename$45,
	"../assets/sounds/sfx-thunder-01.asset.json": original_filename$44,
	"../assets/sounds/sfx-tools-01.asset.json": original_filename$43,
	"../assets/sounds/sfx-tools-02.asset.json": original_filename$42,
	"../assets/sounds/sfx-tools-03.asset.json": original_filename$41,
	"../assets/sounds/sfx-tools-04.asset.json": original_filename$40,
	"../assets/sounds/sfx-tools-05.asset.json": original_filename$39,
	"../assets/sounds/sfx-tree_creak-01.asset.json": original_filename$38,
	"../assets/sounds/sfx-typewriter-01.asset.json": original_filename$37,
	"../assets/sounds/sfx-velcro-01.asset.json": original_filename$36,
	"../assets/sounds/sfx-velcro-02.asset.json": original_filename$35,
	"../assets/sounds/sfx-velcro-03.asset.json": original_filename$34,
	"../assets/sounds/sfx-water-01.asset.json": original_filename$33,
	"../assets/sounds/sfx-water-02.asset.json": original_filename$32,
	"../assets/sounds/sfx-water-03.asset.json": original_filename$31,
	"../assets/sounds/sfx-water-04.asset.json": original_filename$30,
	"../assets/sounds/sfx-water-05.asset.json": original_filename$29,
	"../assets/sounds/sfx-water_lap-01.asset.json": original_filename$28,
	"../assets/sounds/sfx-water_lap-02.asset.json": original_filename$27,
	"../assets/sounds/sfx-whistle-01.asset.json": original_filename$26,
	"../assets/sounds/sfx-whoosh-01.asset.json": original_filename$25,
	"../assets/sounds/sfx-whoosh-02.asset.json": original_filename$24,
	"../assets/sounds/sfx-whoosh-03.asset.json": original_filename$23,
	"../assets/sounds/sfx-whoosh-04.asset.json": original_filename$22,
	"../assets/sounds/sfx-zipper-01.asset.json": original_filename$21
});
var original = {
	chime: localSound({ original_filename: "sfx-bell-02.mp3" }),
	click: localSound(sphere_click_asset_default),
	wind: localSound(sphere_wind_asset_default),
	water: localSound(sphere_water_asset_default),
	steps: localSound(sphere_steps_asset_default),
	door: localSound(sphere_door_asset_default),
	pages: localSound(sphere_pages_asset_default),
	purr: localSound(sphere_purr_asset_default),
	twig: localSound(sphere_twig_asset_default),
	clock: localSound(sphere_clock_asset_default),
	cloth: localSound(sphere_cloth_asset_default),
	splash: localSound(sphere_splash_asset_default),
	rain: localSound(sphere_rain_asset_default),
	birds: localSound(sphere_birds_asset_default),
	fire: localSound(sphere_fire_asset_default),
	wings: localSound(sphere_wings_asset_default),
	bell: localSound(sphere_bell_asset_default),
	sparkle: localSound(sphere_sparkle_asset_default),
	owl: localSound(sphere_owl_asset_default),
	knock: localSound(sphere_knock_asset_default)
};
var sounds = Object.fromEntries(STORY_SOUNDS.map((kind) => [kind, []]));
var ambiences = {};
for (const [kind, url] of Object.entries(original)) sounds[kind].push(url);
for (const path of Object.keys(pointers).sort()) {
	const file = pointers[path];
	const url = file ? localSound({ original_filename: file }) : "";
	const name = /\/(sfx|amb)-([a-z_]+)-(\d+)\.asset\.json$/u.exec(path);
	if (!url || !name) continue;
	const key = name[2] ?? "";
	if (name[1] === "sfx" && STORY_SOUNDS.includes(key)) sounds[key].push(url);
	if (name[1] === "amb" && STORY_AMBIENCES.includes(key)) ambiences[key] = {
		url,
		period: Number(name[3]) / 10
	};
}
var SOUND_ASSETS = sounds;
var AMBIENCE_ASSETS = ambiences;
var sphere_music_mystery_asset_default = {
	version: 1,
	asset_id: "bfba928d-0217-42bf-ba9b-cedffa211846",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/bfba928d-0217-42bf-ba9b-cedffa211846/sphere-music-mystery.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/bfba928d-0217-42bf-ba9b-cedffa211846/sphere-music-mystery.mp3",
	original_filename: "sphere-music-mystery.mp3",
	size: 293033,
	content_type: "audio/mpeg",
	created_at: "2026-11-28T09:40:59Z"
};
var sphere_music_adventure_asset_default = {
	version: 1,
	asset_id: "424a86f5-13b3-4904-b727-a88ac6ad79f4",
	project_id: "12f7d523-1f4d-4660-a764-96e57ef16012",
	url: "/__l5e/assets-v1/424a86f5-13b3-4904-b727-a88ac6ad79f4/sphere-music-adventure.mp3",
	r2_key: "a/v1/12f7d523-1f4d-4660-a764-96e57ef16012/424a86f5-13b3-4904-b727-a88ac6ad79f4/sphere-music-adventure.mp3",
	original_filename: "sphere-music-adventure.mp3",
	size: 293033,
	content_type: "audio/mpeg",
	created_at: "2026-11-28T09:41:03Z"
};
var MUSIC_CROSSFADE_SECONDS = 2.8;
var MUSIC_THEMES = {
	calm: {
		url: localSound(sphere_bed_asset_default),
		period: null
	},
	wonder: {
		url: localSound(sphere_bed_asset_default),
		period: null
	},
	mystery: {
		url: localSound(sphere_music_mystery_asset_default),
		period: 18
	},
	funny: {
		url: localSound(sphere_music_adventure_asset_default),
		period: 18
	},
	adventure: {
		url: localSound(sphere_music_adventure_asset_default),
		period: 18
	}
};
var SOUND_LAYERS = {
	ambience: true,
	room: true,
	sequences: true
};
var QUIET_KINDS = /* @__PURE__ */ new Set([
	"chime",
	"bell",
	"sparkle",
	"magic",
	"gong",
	"ring",
	"gem"
]);
var SIDES = {
	wind: -.2,
	water: .2
};
function soundPan(kind) {
	const fixed = SIDES[kind];
	if (fixed !== void 0) return fixed;
	if (kind.startsWith("steps")) return 0;
	let sum = 0;
	for (const char of kind) sum += char.charCodeAt(0);
	return (sum % 7 - 3) * .1;
}
var WORDS_PER_SEC = 2.3;
function buildTimeline(story) {
	const segments = [];
	let t = 0;
	story.scenes.forEach((sc, i) => {
		const parts = `${sc.title}. ${sc.text}`.match(/[^.!?…]+[.!?…]+[»"]?|\S[^.!?…]*$/g) ?? [sc.text];
		for (const p of parts) {
			const words = p.trim().split(/\s+/).length;
			const dur = Math.max(1.2, words / WORDS_PER_SEC + .4);
			segments.push({
				scene: i,
				text: p.trim(),
				start: t,
				dur
			});
			t += dur;
		}
		t += 1.5;
	});
	return {
		segments,
		total: t
	};
}
var AudioDirector = class {
	ctx = null;
	audio = null;
	music = null;
	bed = null;
	musicSources = /* @__PURE__ */ new Set();
	bedGain = null;
	bedUrl = "";
	moodRevision = 0;
	filter = null;
	speechNotch = null;
	effects = /* @__PURE__ */ new Set();
	events = [];
	turns = /* @__PURE__ */ new Map();
	fx = null;
	surround = null;
	buffers = /* @__PURE__ */ new Map();
	loading = /* @__PURE__ */ new Map();
	revision = 0;
	mood = "wonder";
	load(url) {
		const existing = this.loading.get(url);
		if (existing) return existing;
		const ctx = this.ctx;
		if (!ctx) return Promise.reject(/* @__PURE__ */ new Error("Sound not unlocked"));
		const pending = fetch(url).then(async (response) => {
			if (!response.ok) throw new Error("Sound asset unavailable");
			const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
			this.buffers.set(url, buffer);
			return buffer;
		});
		this.loading.set(url, pending);
		return pending;
	}
	unlock() {
		this.audio ??= acquireAudio();
		this.ctx = this.audio.context;
		if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
		this.load(localSound(sphere_bed_asset_default)).catch(() => {});
	}
	prepare(kinds, ambiences = []) {
		if (!this.ctx) return;
		for (const kind of kinds) for (const url of SOUND_ASSETS[kind] ?? []) this.load(url).catch(() => {});
		for (const ambience of ambiences) {
			const asset = AMBIENCE_ASSETS[ambience];
			if (asset) this.load(asset.url).catch(() => {});
		}
	}
	setMood(mood) {
		const changed = this.mood !== mood;
		this.mood = mood;
		if (this.ctx && this.filter) this.filter.frequency.setTargetAtTime(mood === "calm" ? 2400 : mood === "mystery" ? 3200 : 6500, this.ctx.currentTime, 2);
		if (this.music && (changed || !this.bed)) this.changeBed();
	}
	changeBed() {
		const ctx = this.ctx;
		const master = this.music;
		const theme = MUSIC_THEMES[this.mood];
		if (!ctx || !master || theme.url === this.bedUrl) return;
		const revision = this.revision;
		const moodRevision = ++this.moodRevision;
		this.load(theme.url).then((buffer) => {
			if (this.ctx !== ctx || revision !== this.revision || moodRevision !== this.moodRevision || ctx.state === "closed") return;
			const source = ctx.createBufferSource();
			const gain = ctx.createGain();
			const filter = ctx.createBiquadFilter();
			const notch = ctx.createBiquadFilter();
			source.buffer = buffer;
			source.loop = true;
			source.loopStart = theme.period ? .025 : Math.min(8, buffer.duration / 8);
			source.loopEnd = theme.period ? Math.min(buffer.duration, source.loopStart + theme.period) : Math.max(source.loopStart + 1, buffer.duration - 12);
			filter.type = "lowpass";
			filter.frequency.value = this.mood === "calm" ? 2400 : this.mood === "mystery" ? 3200 : 6500;
			notch.type = "peaking";
			notch.frequency.value = 1800;
			notch.Q.value = .65;
			notch.gain.value = -6;
			gain.gain.value = this.bed ? 0 : 1;
			source.connect(filter).connect(notch).connect(gain).connect(master);
			const previous = this.bed;
			const previousGain = this.bedGain;
			if (previous && previousGain) {
				previousGain.gain.cancelScheduledValues(ctx.currentTime);
				previousGain.gain.setTargetAtTime(0, ctx.currentTime, MUSIC_CROSSFADE_SECONDS / 5);
				gain.gain.setTargetAtTime(1, ctx.currentTime, MUSIC_CROSSFADE_SECONDS / 5);
				previous.stop(ctx.currentTime + MUSIC_CROSSFADE_SECONDS);
			}
			this.musicSources.add(source);
			source.onended = () => {
				this.musicSources.delete(source);
				source.disconnect();
				filter.disconnect();
				notch.disconnect();
				gain.disconnect();
			};
			this.bed = source;
			this.bedGain = gain;
			this.bedUrl = theme.url;
			this.filter = filter;
			this.speechNotch = notch;
			source.start(ctx.currentTime, source.loopStart);
		}).catch(() => {});
	}
	quiet() {
		if (this.ctx && this.music) {
			this.music.gain.cancelScheduledValues(this.ctx.currentTime);
			this.music.gain.setTargetAtTime(0, this.ctx.currentTime, .08);
		}
		this.effects.forEach((source) => {
			try {
				source.stop();
			} catch {}
		});
		this.effects.clear();
		this.events = [];
		if (this.ctx && this.surround) this.surround.gain.gain.setTargetAtTime(0, this.ctx.currentTime, .08);
	}
	startMusic(mood) {
		this.setMood(mood);
		if (this.music) return;
		this.unlock();
		const ctx = this.ctx;
		if (!ctx) return;
		const master = ctx.createGain();
		master.gain.value = 0;
		if (!this.audio) return;
		master.connect(this.audio.ambience);
		this.music = master;
		this.changeBed();
	}
	duck(on, fade = 1, breath = 0) {
		if (!this.ctx || !this.music) return;
		const now = this.ctx.currentTime;
		const open = Number(breath) > 0;
		const pace = !on ? .15 : open ? .12 : .07;
		this.music.gain.cancelScheduledValues(now);
		this.music.gain.setTargetAtTime(soundscapeGain(on, fade, breath), now, pace);
		this.speechNotch?.gain.setTargetAtTime(on && !open ? -6 : on ? -3 : 0, now, pace);
		const surround = this.surround;
		if (surround) surround.gain.gain.setTargetAtTime(ambienceGain(on, fade, breath) * ambienceTrim(surround.kind), now, now - surround.since < 2.5 ? .9 : open || !on ? .2 : .1);
	}
	setAmbience(kind) {
		const ctx = this.ctx;
		if (this.surround?.kind === kind || !kind && !this.surround) return;
		const previous = this.surround;
		this.surround = null;
		if (previous && ctx) {
			previous.gain.gain.setTargetAtTime(0, ctx.currentTime, .5);
			const { source, gain } = previous;
			setTimeout(() => {
				try {
					source?.stop();
				} catch {}
				source?.disconnect();
				gain.disconnect();
			}, 2500);
		}
		const asset = kind && SOUND_LAYERS.ambience ? AMBIENCE_ASSETS[kind] : void 0;
		if (!kind || !asset || !ctx || !this.audio) return;
		const gain = ctx.createGain();
		gain.gain.value = 0;
		gain.connect(this.audio.ambience);
		const entry = {
			kind,
			gain,
			since: ctx.currentTime
		};
		this.surround = entry;
		const revision = this.revision;
		this.load(asset.url).then((buffer) => {
			if (this.surround !== entry || this.revision !== revision || ctx.state === "closed") return;
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.loop = true;
			source.loopStart = .1;
			source.loopEnd = Math.min(buffer.duration, .1 + asset.period);
			source.connect(gain);
			entry.source = source;
			source.start(ctx.currentTime, .1);
		}).catch(() => {});
	}
	effectBus() {
		const ctx = this.ctx;
		if (!ctx || !this.audio) return null;
		if (this.fx) return this.fx.input;
		const input = ctx.createGain();
		input.connect(this.audio.ambience);
		const nodes = [input];
		if (SOUND_LAYERS.room) try {
			const soften = ctx.createBiquadFilter();
			soften.type = "lowpass";
			soften.frequency.value = 3800;
			soften.connect(this.audio.ambience);
			nodes.push(soften);
			for (const [time, level] of [
				[.031, .2],
				[.057, .14],
				[.093, .08]
			]) {
				const delay = ctx.createDelay(.2);
				delay.delayTime.value = time;
				const gain = ctx.createGain();
				gain.gain.value = level;
				input.connect(delay);
				delay.connect(gain);
				gain.connect(soften);
				nodes.push(delay, gain);
			}
		} catch {}
		this.fx = {
			input,
			nodes
		};
		return input;
	}
	sfx(kind, count = 1) {
		const ctx = this.ctx;
		const out = this.effectBus();
		if (!ctx || !out || ctx.state !== "running") return "locked";
		const urls = SOUND_ASSETS[kind] ?? [];
		if (!urls.length) return "missing";
		const ready = urls.flatMap((url) => {
			const buffer = this.buffers.get(url);
			return buffer ? [buffer] : [];
		});
		if (!ready.length) {
			for (const url of urls) this.load(url).catch(() => {});
			return "loading";
		}
		const now = ctx.currentTime;
		this.events = this.events.filter((end) => end > now);
		if (this.events.length >= 2) return "busy";
		const turn = this.turns.get(kind) ?? 0;
		this.turns.set(kind, turn + 1);
		const walking = kind.startsWith("steps");
		const first = ready[turn % ready.length];
		if (!first) return "missing";
		const repeats = SOUND_LAYERS.sequences && first.duration <= 1.2 ? Math.max(1, count) : 1;
		const level = QUIET_KINDS.has(kind) ? .16 : .22;
		let at = now + .02;
		for (let i = 0; i < repeats; i++) {
			const buffer = (walking ? ready[(turn + i) % ready.length] : first) ?? first;
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.playbackRate.value = 1 + (i % 3 - 1) * .025;
			const gain = ctx.createGain();
			gain.gain.value = level * (i === 0 ? 1 : .86 + i % 2 * .08);
			const pan = ctx.createStereoPanner();
			pan.pan.value = soundPan(kind);
			source.connect(gain).connect(pan).connect(out);
			this.effects.add(source);
			source.onended = () => {
				this.effects.delete(source);
				source.disconnect();
				gain.disconnect();
				pan.disconnect();
			};
			source.start(at);
			at += Math.min(.5, Math.max(.26, buffer.duration * .85));
		}
		this.events.push(at);
	}
	stop() {
		this.revision++;
		this.quiet();
		this.musicSources.forEach((source) => {
			try {
				source.stop();
			} catch {}
			source.disconnect();
		});
		this.musicSources.clear();
		this.bed?.disconnect();
		try {
			this.surround?.source?.stop();
		} catch {}
		this.surround?.source?.disconnect();
		this.surround?.gain.disconnect();
		this.surround = null;
		this.fx?.nodes.forEach((node) => node.disconnect());
		this.fx = null;
		this.events = [];
		this.music?.disconnect();
		this.filter?.disconnect();
		this.speechNotch?.disconnect();
		this.audio?.release();
		this.audio = null;
		this.ctx = null;
		this.music = null;
		this.bed = null;
		this.bedGain = null;
		this.bedUrl = "";
		this.filter = null;
		this.speechNotch = null;
		this.buffers.clear();
		this.loading.clear();
	}
};
async function prefetchNarrationScenes(start, count, load, active, concurrency = 2) {
	let next = start;
	const worker = async () => {
		while (active() && next < count) {
			const scene = next++;
			try {
				await load(scene);
			} catch {}
		}
	};
	await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(0, count - start)) }, worker));
}
function useStoryNarration() {
	const getSegment = useServerFn(getNarrationSegment);
	const loader = (0, import_react.useRef)(getSegment);
	loader.current = getSegment;
	const audioRef = (0, import_react.useRef)(null);
	const positionRef = (0, import_react.useRef)({
		elapsed: 0,
		duration: 0
	});
	const level = (0, import_react.useRef)(0);
	const current = (0, import_react.useRef)(null);
	const cache = (0, import_react.useRef)(/* @__PURE__ */ new Map());
	const decoded = (0, import_react.useRef)(/* @__PURE__ */ new Map());
	const downloads = (0, import_react.useRef)(/* @__PURE__ */ new Map());
	const spoken = (0, import_react.useRef)(/* @__PURE__ */ new Map());
	const preparations = (0, import_react.useRef)(/* @__PURE__ */ new Map());
	const preparationRevision = (0, import_react.useRef)(0);
	const preparationStory = (0, import_react.useRef)(null);
	const context = (0, import_react.useRef)(null);
	const audioLease = (0, import_react.useRef)(null);
	const analyser = (0, import_react.useRef)(null);
	const sound = (0, import_react.useRef)(null);
	const nextSound = (0, import_react.useRef)(null);
	const revision = (0, import_react.useRef)(0);
	const wantsPlay = (0, import_react.useRef)(false);
	const mounted = (0, import_react.useRef)(false);
	const [status, setStatus] = (0, import_react.useState)("idle");
	const [scene, setScene] = (0, import_react.useState)(0);
	const [elapsed, setElapsed] = (0, import_react.useState)(0);
	const [duration, setDuration] = (0, import_react.useState)(0);
	const [error, setError] = (0, import_react.useState)(null);
	const [blocked, setBlocked] = (0, import_react.useState)(false);
	const unlock = (0, import_react.useCallback)(() => {
		if (typeof AudioContext === "undefined") return;
		try {
			if (audioLease.current && !audioIsCurrent(audioLease.current)) {
				analyser.current?.disconnect();
				audioLease.current.release();
				audioLease.current = null;
				context.current = null;
				analyser.current = null;
			}
			if (!context.current || context.current.state === "closed") {
				audioLease.current ??= acquireAudio();
				const ctx = audioLease.current.context;
				const meter = ctx.createAnalyser();
				meter.fftSize = 256;
				meter.connect(audioLease.current.speech);
				context.current = ctx;
				analyser.current = meter;
			}
			context.current.resume().catch(() => setBlocked(true));
		} catch {}
	}, []);
	function segment(story, index) {
		const key = `${story.id}:${index}`;
		const existing = cache.current.get(key);
		if (existing) return existing;
		if (story.id.startsWith("early:")) return Promise.reject(/* @__PURE__ */ new Error("Продолжение ещё готовится."));
		const pending = loader.current({ data: {
			storyId: story.id,
			scene: index
		} });
		cache.current.set(key, pending);
		return pending;
	}
	function buffer(story, index) {
		const key = `${story.id}:${index}`;
		const existing = decoded.current.get(key);
		if (existing) return existing;
		const ctx = context.current;
		if (!ctx) return Promise.reject(/* @__PURE__ */ new Error("Звук не готов."));
		const pending = download(story, index).then(async (bytes) => {
			const words = readSpokenWords(bytes);
			const data = await ctx.decodeAudioData(bytes.slice(0));
			if (!data.duration) throw new Error("Пустая запись голоса.");
			const ready = narrationPlaybackBuffer(ctx, data, !story.id.startsWith("early:") && index === story.scenes.length - 1);
			if (words.length) spoken.current.set(key, {
				words,
				lead: trimmedLead(ready)
			});
			return ready;
		});
		decoded.current.set(key, pending);
		return pending;
	}
	function download(story, index) {
		const key = `${story.id}:${index}`;
		const existing = downloads.current.get(key);
		if (existing) return existing;
		const pending = segment(story, index).then(async ({ url }) => {
			const response = await fetch(url);
			if (!response.ok) throw new Error("Не удалось загрузить сохранённый голос.");
			return response.arrayBuffer();
		});
		downloads.current.set(key, pending);
		return pending;
	}
	const prepare = (0, import_react.useCallback)((story, index = 0) => {
		if (preparationStory.current !== story.id) {
			preparationRevision.current++;
			preparationStory.current = story.id;
		}
		const generation = preparationRevision.current;
		const key = `${generation}:${story.id}:${index}`;
		const existing = preparations.current.get(key);
		if (existing) return existing;
		const active = () => mounted.current && preparationRevision.current === generation;
		const load = (next) => context.current ? download(story, next) : segment(story, next);
		const pending = (async () => {
			if (story.id.startsWith("early:")) {
				await load(0);
				if (context.current && active()) await buffer(story, 0);
				return;
			}
			prefetchNarrationScenes(index, story.scenes.length, load, active);
			await load(index);
			if (context.current && active()) await buffer(story, index);
		})();
		preparations.current.set(key, pending);
		return pending;
	}, []);
	function silence() {
		for (const slot of [sound.current, nextSound.current]) {
			if (!slot) continue;
			slot.node.onended = null;
			try {
				slot.node.stop();
			} catch {}
			slot.node.disconnect();
		}
		sound.current = nextSound.current = null;
		audioRef.current?.pause();
		level.current = 0;
	}
	const open = (0, import_react.useRef)(async () => {});
	const lookahead = (0, import_react.useRef)(() => {});
	function createSlot(story, index, data, start, offset, version) {
		const ctx = context.current;
		const meter = analyser.current;
		if (!ctx || !meter) return null;
		const node = ctx.createBufferSource();
		node.buffer = data;
		node.connect(meter);
		const slot = {
			node,
			buffer: data,
			scene: index,
			start,
			offset
		};
		node.onended = () => {
			node.disconnect();
			if (!mounted.current || revision.current !== version || !wantsPlay.current || sound.current !== slot) return;
			const latestStory = current.current?.story ?? story;
			const next = nextSound.current;
			if (next) {
				sound.current = next;
				nextSound.current = null;
				current.current = {
					story: latestStory,
					scene: next.scene
				};
				positionRef.current = {
					elapsed: 0,
					duration: next.buffer.duration
				};
				setScene(next.scene);
				setElapsed(0);
				setDuration(next.buffer.duration);
				decoded.current.delete(`${story.id}:${index}`);
				lookahead.current(latestStory, next, version);
			} else if (latestStory.scenes[index + 1]) open.current(latestStory, index + 1, 0, true);
			else if (latestStory.id.startsWith("early:")) {
				sound.current = null;
				positionRef.current.elapsed = data.duration;
				setElapsed(data.duration);
				setStatus("buffering");
				level.current = 0;
			} else {
				sound.current = null;
				wantsPlay.current = false;
				positionRef.current.elapsed = data.duration;
				setElapsed(data.duration);
				setStatus("ended");
				level.current = 0;
			}
		};
		node.start(start, offset);
		return slot;
	}
	lookahead.current = (story, slot, version) => {
		if (!story.scenes[slot.scene + 1]) return;
		if (story.scenes[slot.scene + 2]) buffer(story, slot.scene + 2).catch(() => {});
		buffer(story, slot.scene + 1).then((data) => {
			if (!mounted.current || revision.current !== version || !wantsPlay.current || sound.current !== slot) return;
			const ctx = context.current;
			if (!ctx) return;
			const start = slot.start + slot.buffer.duration - slot.offset;
			const scheduled = Math.max(start, ctx.currentTime);
			nextSound.current = createSlot(story, slot.scene + 1, data, scheduled, 0, version);
		}).catch(() => {});
	};
	open.current = async (story, index, offset, play) => {
		if (!story.scenes[index]) return;
		const version = ++revision.current;
		silence();
		current.current = {
			story,
			scene: index
		};
		wantsPlay.current = play;
		positionRef.current = {
			elapsed: offset,
			duration: 0
		};
		setScene(index);
		setElapsed(offset);
		setDuration(0);
		setError(null);
		setBlocked(false);
		setStatus("buffering");
		try {
			await prepare(story, index);
			if (!mounted.current || version !== revision.current) return;
			const ctx = context.current;
			if (ctx) {
				const data = await buffer(story, index);
				if (!mounted.current || version !== revision.current) return;
				positionRef.current.duration = data.duration;
				setDuration(data.duration);
				if (!wantsPlay.current) {
					setStatus("paused");
					return;
				}
				await ctx.resume();
				if (!mounted.current || version !== revision.current) return;
				if (ctx.state !== "running") {
					wantsPlay.current = false;
					setBlocked(true);
					setStatus("paused");
					return;
				}
				const bounded = Math.min(offset, Math.max(0, data.duration - .01));
				const playingStory = current.current?.story ?? story;
				const slot = createSlot(playingStory, index, data, ctx.currentTime + .015, bounded, version);
				if (!slot) throw new Error("Звук не готов.");
				sound.current = slot;
				setStatus("playing");
				lookahead.current(playingStory, slot, version);
			} else {
				const audio = audioRef.current;
				if (!audio) return;
				const { url } = await segment(story, index);
				if (!mounted.current || version !== revision.current) return;
				audio.volume = 1;
				audio.playbackRate = 1;
				audio.preservesPitch = true;
				audio.src = url;
				audio.load();
				if (offset > 0) audio.addEventListener("loadedmetadata", () => {
					if (revision.current === version) audio.currentTime = Math.min(offset, Math.max(0, audio.duration - .01));
				}, { once: true });
				if (wantsPlay.current) try {
					await audio.play();
				} catch {
					if (revision.current === version) {
						wantsPlay.current = false;
						setBlocked(true);
						setStatus("paused");
					}
				}
				else setStatus("paused");
			}
		} catch (problem) {
			if (!mounted.current || version !== revision.current) return;
			wantsPlay.current = false;
			setError(problem instanceof Error ? problem.message : "Голос не готов. Сказка сохранена.");
			setStatus("error");
		}
	};
	const start = (0, import_react.useCallback)((story, index = 0, offset = 0, play = true) => {
		unlock();
		open.current(story, index, offset, play);
	}, [unlock]);
	const seedOpening = (0, import_react.useCallback)((story, url) => {
		cache.current.set(`${story.id}:0`, Promise.resolve({ url }));
	}, []);
	const promote = (0, import_react.useCallback)((story) => {
		const entry = current.current;
		const prose = (value) => (value.scenes[0]?.text ?? "").replace(/\s+/gu, " ").trim();
		if (!entry?.story.id.startsWith("early:") || prose(entry.story) !== prose(story)) return false;
		const oldKey = `${entry.story.id}:0`;
		const key = `${story.id}:0`;
		const audio = cache.current.get(oldKey);
		const bytes = downloads.current.get(oldKey);
		const data = decoded.current.get(oldKey);
		const words = spoken.current.get(oldKey);
		if (audio) cache.current.set(key, audio);
		if (bytes) downloads.current.set(key, bytes);
		if (data) decoded.current.set(key, data);
		if (words) spoken.current.set(key, words);
		current.current = {
			story,
			scene: entry.scene
		};
		if (sound.current && wantsPlay.current) lookahead.current(story, sound.current, revision.current);
		else if (wantsPlay.current && positionRef.current.duration > 0 && positionRef.current.elapsed >= positionRef.current.duration && story.scenes[1]) open.current(story, 1, 0, true);
		else if (wantsPlay.current && positionRef.current.duration > 0 && positionRef.current.elapsed >= positionRef.current.duration) {
			wantsPlay.current = false;
			setStatus("ended");
		}
		return true;
	}, []);
	const stop = (0, import_react.useCallback)(() => {
		revision.current++;
		preparationRevision.current++;
		preparationStory.current = null;
		wantsPlay.current = false;
		silence();
		current.current = null;
		const audio = audioRef.current;
		if (audio) {
			audio.removeAttribute("src");
			audio.load();
			audio.volume = 1;
			audio.playbackRate = 1;
		}
		positionRef.current = {
			elapsed: 0,
			duration: 0
		};
		setStatus("idle");
		setError(null);
		setBlocked(false);
	}, []);
	const pause = (0, import_react.useCallback)(() => {
		if (!current.current || !wantsPlay.current) return;
		const slot = sound.current;
		if (slot && context.current) positionRef.current.elapsed = Math.min(slot.buffer.duration, slot.offset + Math.max(0, context.current.currentTime - slot.start));
		else if (audioRef.current && !context.current) positionRef.current.elapsed = audioRef.current.currentTime;
		revision.current++;
		wantsPlay.current = false;
		silence();
		setElapsed(positionRef.current.elapsed);
		setStatus("paused");
	}, []);
	const resume = (0, import_react.useCallback)(() => {
		const entry = current.current;
		if (!entry || wantsPlay.current) return;
		unlock();
		open.current(entry.story, entry.scene, positionRef.current.elapsed, true);
	}, [unlock]);
	const retry = (0, import_react.useCallback)(() => {
		const entry = current.current;
		if (!entry || wantsPlay.current || entry.story.id.startsWith("early:")) return;
		const key = `${entry.story.id}:${entry.scene}`;
		cache.current.set(key, loader.current({ data: {
			storyId: entry.story.id,
			scene: entry.scene,
			retry: true
		} }));
		downloads.current.delete(key);
		decoded.current.delete(key);
		preparations.current.clear();
		unlock();
		open.current(entry.story, entry.scene, positionRef.current.elapsed, true);
	}, [unlock]);
	const toggle = (0, import_react.useCallback)(() => {
		if (wantsPlay.current) pause();
		else resume();
	}, [pause, resume]);
	const seek = (0, import_react.useCallback)((time) => {
		const entry = current.current;
		if (!entry) return;
		const { segments, total } = buildTimeline(entry.story);
		const bounded = Math.min(total - .1, Math.max(0, time));
		const target = segments.find((part) => part.start + part.dur > bounded) ?? segments.at(-1);
		if (!target) return;
		const beginning = segments.find((part) => part.scene === target.scene)?.start ?? 0;
		open.current(entry.story, target.scene, bounded - beginning, wantsPlay.current);
	}, []);
	(0, import_react.useEffect)(() => {
		mounted.current = true;
		let frame = 0;
		let lastUpdate = 0;
		const bytes = /* @__PURE__ */ new Uint8Array(256);
		const measure = (now) => {
			const slot = sound.current;
			const ctx = context.current;
			if (slot && ctx && wantsPlay.current) {
				positionRef.current = {
					elapsed: Math.min(slot.buffer.duration, slot.offset + Math.max(0, ctx.currentTime - slot.start)),
					duration: slot.buffer.duration
				};
				analyser.current?.getByteTimeDomainData(bytes);
				level.current = Math.min(1, Math.sqrt(bytes.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / bytes.length) * 5);
				if (now - lastUpdate > 200) {
					setElapsed(positionRef.current.elapsed);
					lastUpdate = now;
				}
			}
			frame = requestAnimationFrame(measure);
		};
		frame = requestAnimationFrame(measure);
		const audio = audioRef.current;
		const playing = () => {
			if (!wantsPlay.current) {
				audio?.pause();
				return;
			}
			setStatus("playing");
			setBlocked(false);
			const entry = current.current;
			if (entry?.story.scenes[entry.scene + 1]) segment(entry.story, entry.scene + 1).catch(() => {});
		};
		const time = () => {
			if (!audio || context.current) return;
			positionRef.current = {
				elapsed: audio.currentTime,
				duration: Number.isFinite(audio.duration) ? audio.duration : 0
			};
			setElapsed(audio.currentTime);
			setDuration(positionRef.current.duration);
		};
		const ended = () => {
			const entry = current.current;
			if (!entry || !wantsPlay.current || context.current) return;
			if (entry.story.scenes[entry.scene + 1]) open.current(entry.story, entry.scene + 1, 0, true);
			else {
				if (entry.story.id.startsWith("early:")) {
					setStatus("buffering");
					level.current = 0;
					return;
				}
				wantsPlay.current = false;
				setStatus("ended");
				level.current = 0;
			}
		};
		const waiting = () => {
			if (wantsPlay.current && !context.current) setStatus("buffering");
		};
		const failed = () => {
			if (current.current && audio?.getAttribute("src") && !context.current) {
				wantsPlay.current = false;
				setError("Звук прервался. Текст сказки сохранён.");
				setStatus("error");
			}
		};
		const listeners = {
			playing,
			timeupdate: time,
			loadedmetadata: time,
			waiting,
			ended,
			error: failed
		};
		Object.entries(listeners).forEach(([event, handler]) => audio?.addEventListener(event, handler));
		const hide = () => {
			revision.current++;
			preparationRevision.current++;
			wantsPlay.current = false;
			silence();
		};
		window.addEventListener("pagehide", hide);
		return () => {
			mounted.current = false;
			hide();
			cancelAnimationFrame(frame);
			Object.entries(listeners).forEach(([event, handler]) => audio?.removeEventListener(event, handler));
			window.removeEventListener("pagehide", hide);
			analyser.current?.disconnect();
			audioLease.current?.release();
			audioLease.current = null;
			context.current = null;
			analyser.current = null;
			decoded.current.clear();
			spoken.current.clear();
			downloads.current.clear();
			preparations.current.clear();
		};
	}, []);
	return {
		audioRef,
		positionRef,
		spokenRef: spoken,
		level,
		status,
		scene,
		elapsed,
		duration,
		error,
		blocked,
		start,
		stop,
		toggle,
		pause,
		resume,
		retry,
		seek,
		unlock,
		prepare,
		seedOpening,
		promote
	};
}
var WAITING_FIRST_DELAY = 1200;
var ROAD_GAP = 2800;
var WAITING_GAP = 8e3;
var ThinkingSpeechPlayer = class {
	level = { current: 0 };
	ctx = null;
	audio = null;
	meter = null;
	recordings = /* @__PURE__ */ new Map();
	source = null;
	timer;
	revision = 0;
	draining = null;
	active = false;
	exhausted = false;
	frame = 0;
	unlock() {
		if (typeof AudioContext === "undefined") return;
		try {
			if (this.audio && !audioIsCurrent(this.audio)) {
				this.meter?.disconnect();
				this.audio.release();
				this.audio = null;
				this.meter = null;
				this.recordings.clear();
			}
			this.audio ??= acquireAudio();
			this.ctx = this.audio.context;
			if (!this.meter) {
				this.meter = this.ctx.createAnalyser();
				this.meter.fftSize = 256;
				this.meter.connect(this.audio.speech);
			}
			this.ctx.resume().catch(() => {});
		} catch {}
	}
	load(index, loader) {
		const existing = this.recordings.get(index);
		if (existing) return existing;
		const ctx = this.ctx;
		const pending = ctx ? loader(index).then(async (line) => {
			if (!line) {
				this.exhausted = true;
				return null;
			}
			const buffer = await ctx.decodeAudioData(line.bytes);
			normalizeSpeechBuffer(buffer);
			return {
				buffer,
				road: line.road
			};
		}).catch(() => null) : Promise.resolve(null);
		this.recordings.set(index, pending);
		return pending;
	}
	start(loader) {
		this.stop();
		this.recordings.clear();
		this.exhausted = false;
		this.active = true;
		const version = this.revision;
		let next = 0;
		let gap = WAITING_GAP;
		const live = () => this.active && this.revision === version;
		const schedule = (delay) => {
			if (!live() || this.exhausted || next >= 8) return;
			this.timer = setTimeout(() => void speak(), delay);
		};
		const speak = async () => {
			const line = await this.load(next++, loader);
			const ctx = this.ctx;
			if (!live()) return;
			if (!line || !ctx || !this.meter) {
				schedule(gap);
				return;
			}
			gap = line.road ? ROAD_GAP : WAITING_GAP;
			try {
				await ctx.resume();
				if (!live() || ctx.state !== "running") return;
				const source = ctx.createBufferSource();
				source.buffer = line.buffer;
				source.connect(this.meter);
				this.source = source;
				source.onended = () => {
					source.disconnect();
					if (this.source !== source) return;
					this.source = null;
					this.level.current = 0;
					this.draining?.();
					this.draining = null;
					schedule(gap);
				};
				source.start();
				if (line.road && next < 8 && !this.exhausted) this.load(next, loader);
			} catch {
				this.source?.disconnect();
				this.source = null;
				schedule(gap);
			}
		};
		const samples = /* @__PURE__ */ new Uint8Array(256);
		const measure = () => {
			if (!this.active && !this.source) return;
			if (this.source) {
				this.meter?.getByteTimeDomainData(samples);
				this.level.current = Math.min(1, Math.sqrt(samples.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / samples.length) * 5);
			}
			this.frame = requestAnimationFrame(measure);
		};
		this.frame = requestAnimationFrame(measure);
		schedule(WAITING_FIRST_DELAY);
	}
	finish() {
		this.active = false;
		clearTimeout(this.timer);
		if (!this.source) return Promise.resolve();
		return new Promise((resolve) => {
			this.draining = resolve;
		});
	}
	stop() {
		this.active = false;
		this.revision++;
		clearTimeout(this.timer);
		cancelAnimationFrame(this.frame);
		if (this.source) {
			this.source.onended = null;
			try {
				this.source.stop();
			} catch {}
			this.source.disconnect();
			this.source = null;
		}
		this.draining?.();
		this.draining = null;
		this.level.current = 0;
	}
	close() {
		this.stop();
		this.meter?.disconnect();
		this.audio?.release();
		this.audio = null;
		this.ctx = null;
		this.meter = null;
		this.recordings.clear();
	}
};
function useThinkingSpeech(requestId) {
	const player = (0, import_react.useRef)(null);
	const level = (0, import_react.useRef)(0);
	const fetchLine = useServerFn(getWaitingSpeech);
	const unlock = (0, import_react.useCallback)(() => {
		player.current ??= new ThinkingSpeechPlayer();
		player.current.unlock();
	}, []);
	const stop = (0, import_react.useCallback)(() => player.current?.stop(), []);
	const finish = (0, import_react.useCallback)(() => player.current?.finish() ?? Promise.resolve(), []);
	(0, import_react.useEffect)(() => {
		if (!requestId) return;
		player.current ??= new ThinkingSpeechPlayer();
		player.current.unlock();
		player.current.start(async (index) => {
			const { audio, road } = await fetchLine({ data: {
				requestId,
				index
			} });
			if (!audio) return null;
			const binary = atob(audio);
			const bytes = new Uint8Array(binary.length);
			for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
			return {
				bytes: bytes.buffer,
				road: road === true
			};
		});
		let frame = 0;
		const measure = () => {
			level.current = player.current?.level.current ?? 0;
			frame = requestAnimationFrame(measure);
		};
		frame = requestAnimationFrame(measure);
		const hide = () => {
			if (document.hidden) stop();
		};
		document.addEventListener("visibilitychange", hide);
		window.addEventListener("pagehide", stop);
		return () => {
			stop();
			cancelAnimationFrame(frame);
			level.current = 0;
			document.removeEventListener("visibilitychange", hide);
			window.removeEventListener("pagehide", stop);
		};
	}, [
		requestId,
		stop,
		fetchLine
	]);
	(0, import_react.useEffect)(() => () => player.current?.close(), []);
	return {
		unlock,
		stop,
		finish,
		level
	};
}
function useStorySoundscape(options) {
	const director = (0, import_react.useRef)(null);
	const level = (0, import_react.useRef)(0);
	const pulse = (0, import_react.useRef)(0);
	const tailUntil = (0, import_react.useRef)(0);
	const cues = (0, import_react.useMemo)(() => {
		const part = options.story?.scenes[options.scene];
		return part ? sceneSoundCues(part.text, options.scene === 0 ? `${options.story?.title ?? ""}.` : "", part.soundCues) : [];
	}, [options.story, options.scene]);
	const latest = (0, import_react.useRef)({
		...options,
		cues
	});
	latest.current = {
		...options,
		cues
	};
	const unlock = (0, import_react.useCallback)(() => {
		tailUntil.current = 0;
		try {
			director.current ??= new AudioDirector();
			director.current.unlock();
		} catch {
			director.current?.stop();
			director.current = null;
		}
	}, []);
	const stop = (0, import_react.useCallback)(() => {
		tailUntil.current = 0;
		director.current?.stop();
		director.current = null;
		pulse.current = 0;
		level.current = 0;
	}, []);
	const finish = (0, import_react.useCallback)(() => {
		tailUntil.current = performance.now() + OUTRO_MS;
		pulse.current = 0;
		level.current = 0;
	}, []);
	(0, import_react.useEffect)(() => {
		let frame = 0;
		let wasActive = false;
		let key = "";
		let previous = 0;
		let began = 0;
		let lastDuck = -1;
		let lastMood = null;
		let speechUntil = 0;
		let effectUntil = 0;
		const fired = /* @__PURE__ */ new Set();
		let timed = [];
		let timedFor = "";
		let gaps = [];
		let preparedFor = null;
		function measure(now) {
			frame = requestAnimationFrame(measure);
			const value = latest.current;
			const engine = director.current;
			const audio = value.audio.current;
			if (engine && now < tailUntil.current && !document.hidden) {
				engine.duck(false, outroFade(tailUntil.current - now));
				return;
			}
			if (tailUntil.current > 0) {
				stop();
				wasActive = false;
				return;
			}
			const active = !document.hidden && (value.preparing || value.playing && Boolean(value.position || audio && !audio.paused));
			if (!engine || !active) {
				if (wasActive) engine?.quiet();
				wasActive = false;
				lastDuck = -1;
				pulse.current = 0;
				level.current = 0;
				return;
			}
			const final = Boolean(value.story && !value.story.id.startsWith("early:") && value.scene === value.story.scenes.length - 1);
			const mood = final ? "calm" : value.story?.scenes[value.scene]?.mood ?? value.story?.mood ?? "wonder";
			if (!wasActive) {
				began = now;
				wasActive = true;
			}
			if (value.story && preparedFor !== value.story.id) {
				preparedFor = value.story.id;
				const kinds = /* @__PURE__ */ new Set();
				const places = /* @__PURE__ */ new Set();
				value.story.scenes.forEach((part, index) => {
					const prefix = index === 0 ? `${value.story?.title ?? ""}.` : "";
					for (const cue of sceneSoundCues(part.text, prefix, part.soundCues)) kinds.add(cue.kind);
					if (part.ambience) places.add(part.ambience);
				});
				engine.prepare(kinds, places);
			}
			if (!engine.music) engine.startMusic(mood);
			else if (lastMood !== mood) engine.setMood(mood);
			lastMood = mood;
			const elapsed = value.position?.current.elapsed ?? audio?.currentTime ?? 0;
			const duration = value.position?.current.duration ?? audio?.duration ?? 0;
			const ending = final && Number.isFinite(duration) && duration > 0 ? Math.max(.35, Math.min(1, (duration - elapsed) / 12)) : 1;
			if (value.speechLevel.current > .055) speechUntil = now + 650;
			const nextKey = `${value.story?.id ?? "handoff"}:${value.scene}`;
			const narrating = value.playing && Boolean(value.story);
			const scene = narrating ? value.spoken?.current.get(nextKey) : void 0;
			const timingKey = `${nextKey}:${duration > 0 ? 1 : 0}:${scene ? 1 : 0}`;
			if (timedFor !== timingKey) {
				timedFor = timingKey;
				const title = value.scene === 0 ? value.story?.title ?? "" : "";
				const unspoken = scene && title && !spokenStartsWith(scene.words, title) ? speechTokens(title).length : 0;
				timed = timedSoundCues(value.cues, duration, scene, unspoken);
				gaps = scene ? speechGaps(scene.words, scene.lead, MIX.pause) : [];
			}
			if (now - lastDuck > 50) {
				const breath = now < effectUntil ? 0 : breathDepth(gaps, elapsed);
				engine.duck(value.playing || now < speechUntil, ending * Math.min(1, (now - began) / 450), breath);
				lastDuck = now;
			}
			if (key !== nextKey) {
				key = nextKey;
				previous = elapsed;
				fired.clear();
				engine.setAmbience(narrating ? value.story?.scenes[value.scene]?.ambience ?? null : null);
			} else if (value.playing && (value.position || audio && !audio.paused)) {
				for (const cue of crossedSoundCues(timed, previous, elapsed, duration, final)) {
					if (fired.has(cue.id)) continue;
					fired.add(cue.id);
					const skipped = engine.sfx(cue.kind, cue.count ?? 1);
					if (skipped) console.debug("sound skipped", {
						kind: cue.kind,
						reason: skipped
					});
					else {
						pulse.current = .32;
						effectUntil = now + MIX.effectHold * 1e3;
					}
				}
				previous = elapsed;
			}
			pulse.current *= .975;
			level.current = Math.min(1, value.speechLevel.current + .025 * ending * (.5 + Math.sin(now / 1800) * .5));
		}
		frame = requestAnimationFrame(measure);
		const hide = () => {
			if (document.hidden) stop();
		};
		document.addEventListener("visibilitychange", hide);
		window.addEventListener("pagehide", stop);
		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("visibilitychange", hide);
			window.removeEventListener("pagehide", stop);
			stop();
		};
	}, [stop]);
	return {
		unlock,
		stop,
		finish,
		level,
		pulse
	};
}
var StoryFailed = class extends Error {};
var STORY_CONNECT_MS = 15e3;
function waitForStory(requestId, io) {
	return new Promise((resolve, reject) => {
		let settled = false;
		const finish = () => {
			if (settled) return false;
			settled = true;
			clearInterval(timer);
			clearTimeout(limit);
			return true;
		};
		const done = (storyId) => {
			if (finish()) resolve({ storyId });
		};
		const fail = (problem) => {
			if (finish()) reject(problem);
		};
		let opening = false;
		let attempts = 0;
		const open = () => {
			opening = true;
			attempts++;
			io.open(requestId).then((result) => {
				opening = false;
				if ("storyId" in result) done(result.storyId);
			}, (problem) => {
				opening = false;
				if (problem instanceof StoryFailed) fail(problem);
			});
		};
		const timer = setInterval(() => {
			io.poll().then((row) => {
				if (!row || row.id !== requestId) return;
				if (row.status === "saved" && row.story_id) done(row.story_id);
				else if (row.status === "error") fail(new StoryFailed("Сказка не получилась. Можно попросить Морфея ещё раз."));
				else if (row.status === "pending" && !opening && attempts < 4) open();
			}, () => {});
		}, io.intervalMs ?? 2500);
		const limit = setTimeout(() => fail(new StoryFailed("Сказка пока не готова. Попробуйте ещё раз.")), io.limitMs ?? 36e4);
		open();
	});
}
async function openStory(requestId, onFirstScene) {
	const token = await accountToken();
	if (!token) throw new StoryFailed("Войдите в аккаунт через замочек.");
	const connect = new AbortController();
	const stalled = setTimeout(() => connect.abort(), STORY_CONNECT_MS);
	const response = await fetch("/api/sphere-story", {
		method: "POST",
		signal: connect.signal,
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json"
		},
		body: JSON.stringify({ requestId })
	}).finally(() => clearTimeout(stalled));
	let result = {};
	const reader = response.body?.getReader();
	if (!reader) throw new Error("Story connection has no body");
	const decoder = new TextDecoder();
	let pending = "";
	let delivered = false;
	function line(text) {
		if (!text.trim()) return;
		try {
			const parsed = JSON.parse(text);
			const early = earlySceneSchema.safeParse(parsed);
			if (early.success) {
				if (!delivered && early.data.requestId === requestId) {
					delivered = true;
					onFirstScene?.(early.data);
				}
			} else if (parsed && typeof parsed === "object") result = parsed;
		} catch {}
	}
	while (true) {
		const chunk = await reader.read();
		pending += decoder.decode(chunk.value, { stream: !chunk.done });
		const lines = pending.split("\n");
		pending = lines.pop() ?? "";
		lines.forEach(line);
		if (chunk.done) {
			line(pending);
			break;
		}
	}
	if (typeof result.storyId === "string") return { storyId: result.storyId };
	if (result.running === true) return { running: true };
	if (typeof result.error === "string" && response.status < 500) throw new StoryFailed(result.error);
	throw new Error("Story connection ended without an answer");
}
function awaitSphereStory(requestId, poll, onFirstScene) {
	return waitForStory(requestId, {
		open: (id) => openStory(id, onFirstScene),
		poll
	});
}
var placeholder = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
	className: "sphere-scene",
	"aria-hidden": "true"
});
function SphereExperience({ restored = null, interruptedTalk = false }) {
	const { user, ready } = useAccount();
	const reducedMotion = useReducedMotion();
	const world = useUniverse();
	const refresh = useServerFn(loadUniverse);
	const restore = useServerFn(loadSphereStory);
	const save = useServerFn(saveSpherePlayback);
	const saveEarly = useServerFn(saveEarlyPlayback);
	const [notice, setNotice] = (0, import_react.useState)(null);
	const [mode, setMode] = (0, import_react.useState)("idle");
	const [story, setStory] = (0, import_react.useState)(null);
	const [holding, setHolding] = (0, import_react.useState)(false);
	const [paused, setPaused] = (0, import_react.useState)(interruptedTalk);
	const pausedRef = (0, import_react.useRef)(interruptedTalk);
	const modeRef = (0, import_react.useRef)(mode);
	modeRef.current = mode;
	const interrupt = (0, import_react.useRef)(() => {});
	const request = (0, import_react.useRef)(null);
	const narration = useStoryNarration();
	const [transitionMusic, setTransitionMusic] = (0, import_react.useState)(false);
	const prepare = (0, import_react.useRef)(async () => {});
	const startedRequest = (0, import_react.useRef)(null);
	const waitingGreeting = (0, import_react.useRef)(false);
	const preparedStory = (0, import_react.useRef)(null);
	const earlyStory = (0, import_react.useRef)(null);
	const earlyStarted = (0, import_react.useRef)(false);
	const finishHandoff = (0, import_react.useRef)(() => {});
	const leave = (0, import_react.useRef)(() => {});
	const pending = (0, import_react.useRef)(null);
	const lastRestored = (0, import_react.useRef)(null);
	const savedPosition = (0, import_react.useRef)({
		scene: 0,
		elapsed: 0
	});
	const version = (0, import_react.useRef)(0);
	const live = (0, import_react.useRef)(true);
	const suppression = (0, import_react.useRef)(false);
	const pointer = (0, import_react.useRef)(null);
	const completed = (0, import_react.useRef)(false);
	const playbackOutcome = (0, import_react.useRef)("stopped");
	const gate = (0, import_react.useMemo)(() => createHoldGate(() => {
		setHolding(false);
		suppression.current = true;
		leave.current();
	}), []);
	const voice = useLiveVoice({
		startData: async () => {
			const token = await accountToken();
			if (!token) throw new Error("Войдите в аккаунт через замочек.");
			return { token };
		},
		onEvent: (event) => {
			if (event.type === "app.memory.error") setNotice(event.error?.message ?? "Разговор не сохранён.");
			if (event.type === "app.story.preparing") setTransitionMusic(true);
			if (event.type === "app.story.error") setNotice(event.error?.message ?? "Не удалось начать сказку.");
			if (event.type === "app.story.preparing.cancelled") setTransitionMusic(false);
			if (event.type === "app.speech.handoff.completed" || event.type === "app.speech.handoff.skipped" || event.type === "app.closed") finishHandoff.current();
			if (event.type === "app.closed" && event["interrupted"] === true && modeRef.current === "idle" && !pausedRef.current) {
				pausedRef.current = true;
				setPaused(true);
				setTransitionMusic(false);
			}
			if (event.type === "app.story.requested" && typeof event["requestId"] === "string" && request.current !== event["requestId"]) {
				pending.current = event["requestId"];
				request.current = event["requestId"];
				setTransitionMusic(false);
				waitingGreeting.current = event["hasHandoff"] !== false;
				setMode(waitingGreeting.current ? "handoff" : "creating");
				prepare.current(event["requestId"], waitingGreeting.current);
			}
		}
	});
	const [waitingFor, setWaitingFor] = (0, import_react.useState)(null);
	const thinking = useThinkingSpeech(mode === "creating" && !paused ? waitingFor : null);
	const active = voice.status === "connecting" || voice.status === "connected";
	const soundscape = useStorySoundscape({
		story,
		scene: narration.scene,
		preparing: !paused && (transitionMusic || mode === "handoff" || mode === "creating" || mode === "story" && narration.status === "buffering"),
		playing: !paused && mode === "story" && narration.status === "playing",
		speechLevel: mode === "story" ? narration.level : mode === "creating" ? thinking.level : voice.level,
		position: narration.positionRef,
		audio: narration.audioRef,
		spoken: narration.spokenRef
	});
	const state = paused ? "resting" : mode === "sleep" ? "sleeping" : mode === "creating" || mode === "resume" && !story ? "thinking" : mode === "story" || mode === "resume" && story ? narration.status === "playing" ? "speaking" : narration.status === "buffering" ? "thinking" : "resting" : voice.status === "connecting" ? "thinking" : voice.status === "connected" ? transitionMusic && voice.phase === "listening" ? "thinking" : voice.phase : "resting";
	const waking = mode === "idle" && voice.status === "connecting";
	const error = paused ? null : notice ?? narration.error ?? (mode === "idle" || mode === "handoff" ? voice.error : null);
	const snapshot = (0, import_react.useRef)({
		story,
		scene: narration.scene,
		elapsed: narration.elapsed
	});
	snapshot.current = {
		story,
		scene: narration.scene,
		elapsed: narration.elapsed
	};
	const persistPosition = (finished = false) => {
		const value = snapshot.current;
		if (!value.story || !user) return;
		if (value.story.id.startsWith("early:")) {
			if (finished || completed.current) return;
			saveEarly({ data: {
				requestId: value.story.id.slice(6),
				elapsed: narration.positionRef?.current.elapsed ?? value.elapsed
			} }).catch(() => {});
			return;
		}
		save({ data: {
			storyId: value.story.id,
			scene: value.scene,
			elapsed: narration.positionRef?.current.elapsed ?? value.elapsed,
			finished: finished || completed.current,
			...finished || completed.current ? { playbackOutcome: playbackOutcome.current } : {}
		} }).catch(() => {});
	};
	const tell = (next) => narration.start(next, 0, 0, !pausedRef.current);
	interrupt.current = (cause) => {
		if (pausedRef.current) return;
		const talking = mode === "idle" && active;
		const telling = mode === "story" && (narration.status === "playing" || narration.status === "buffering");
		if (!talking && !telling && !(mode === "handoff" || mode === "creating")) return;
		if (cause === "offline" && !talking) return;
		pausedRef.current = true;
		setPaused(true);
		gate.cancel();
		setHolding(false);
		pointer.current = null;
		if (telling) {
			narration.pause();
			persistPosition();
		}
		if (talking) {
			setTransitionMusic(false);
			voice.pause();
		}
		if (mode === "handoff") voice.stop();
		thinking.stop();
		soundscape.stop();
	};
	leave.current = (next = "idle") => {
		pausedRef.current = false;
		setPaused(false);
		completed.current = true;
		version.current++;
		pending.current = null;
		waitingGreeting.current = false;
		preparedStory.current = null;
		earlyStory.current = null;
		earlyStarted.current = false;
		gate.cancel();
		setHolding(false);
		persistPosition(true);
		narration.stop();
		setTransitionMusic(false);
		voice.stop();
		if (next === "sleep") soundscape.finish();
		else soundscape.stop();
		setStory(null);
		setMode(next);
	};
	finishHandoff.current = () => {
		if (!live.current || !waitingGreeting.current) return;
		waitingGreeting.current = false;
		pending.current = null;
		voice.stop();
		const prepared = preparedStory.current;
		if (prepared) {
			preparedStory.current = null;
			setStory(prepared);
			setMode("story");
			tell(prepared);
		} else if (earlyStory.current) {
			earlyStarted.current = true;
			setStory(earlyStory.current);
			setMode("story");
			tell(earlyStory.current);
		} else setMode("creating");
	};
	prepare.current = async (id, keepGreeting = false) => {
		if (!live.current || startedRequest.current === id) return;
		startedRequest.current = id;
		preparedStory.current = null;
		earlyStory.current = null;
		earlyStarted.current = false;
		completed.current = false;
		playbackOutcome.current = "stopped";
		const my = ++version.current;
		setWaitingFor(id);
		if (!keepGreeting) {
			waitingGreeting.current = false;
			pending.current = null;
			voice.stop();
			setMode("creating");
		}
		setNotice(null);
		try {
			const result = await awaitSphereStory(id, restore, (opening) => {
				if (!live.current || my !== version.current || earlyStory.current) return;
				const first = {
					id: `early:${id}`,
					title: opening.title,
					summary: "",
					genre: "",
					mood: "wonder",
					createdAt: (/* @__PURE__ */ new Date()).toISOString(),
					scenes: [{
						title: opening.sceneTitle,
						text: opening.text,
						art: "forest",
						sfx: "",
						soundCues: []
					}]
				};
				earlyStory.current = first;
				narration.seedOpening(first, opening.url);
				if (waitingGreeting.current) return;
				thinking.finish().then(() => {
					if (!live.current || my !== version.current || earlyStarted.current || earlyStory.current !== first) return;
					earlyStarted.current = true;
					setStory(first);
					setMode("story");
					tell(first);
				});
			});
			const cloud = await refresh();
			if (cloud) replaceUniverse(cloud);
			if (!live.current || my !== version.current) {
				if (live.current) await save({ data: {
					storyId: result.storyId,
					scene: 0,
					elapsed: 0,
					finished: true,
					playbackOutcome: "stopped"
				} });
				return;
			}
			const created = cloud?.stories.find((entry) => entry.id === result.storyId);
			if (!created) throw new Error("Сказка сохранена, но пока не открылась. Её текст есть в чате для родителей.");
			savedPosition.current = {
				scene: 0,
				elapsed: 0
			};
			await (earlyStarted.current ? narration.prepare(created, 1) : narration.prepare(created)).catch(() => {});
			if (!live.current || my !== version.current) return;
			if (earlyStarted.current && narration.promote(created)) {
				setStory(created);
				earlyStory.current = null;
			} else if (waitingGreeting.current) preparedStory.current = created;
			else if (earlyStarted.current) {
				earlyStory.current = null;
				setStory(created);
				narration.start(created, 0, narration.positionRef?.current.elapsed ?? 0, !pausedRef.current);
			} else {
				earlyStory.current = null;
				await thinking.finish();
				if (!live.current || my !== version.current) return;
				setStory(created);
				setMode("story");
				tell(created);
			}
		} catch (problem) {
			if (live.current && my === version.current) {
				setTransitionMusic(false);
				waitingGreeting.current = false;
				pending.current = null;
				voice.stop();
				narration.stop();
				soundscape.stop();
				pausedRef.current = false;
				setPaused(false);
				setMode("idle");
				setNotice(problem instanceof Error ? problem.message : "Сказка пока не готова. Попробуйте ещё раз.");
			}
		}
	};
	(0, import_react.useEffect)(() => {
		live.current = true;
		return () => {
			live.current = false;
			version.current++;
			gate.cancel();
		};
	}, [gate]);
	(0, import_react.useEffect)(() => {
		const hidden = () => {
			if (document.hidden) interrupt.current();
		};
		const gone = () => interrupt.current();
		const offline = () => interrupt.current("offline");
		document.addEventListener("visibilitychange", hidden);
		window.addEventListener("pagehide", gone);
		window.addEventListener("offline", offline);
		const forget = onAudioInterrupted(gone);
		return () => {
			document.removeEventListener("visibilitychange", hidden);
			window.removeEventListener("pagehide", gone);
			window.removeEventListener("offline", offline);
			forget();
		};
	}, []);
	(0, import_react.useEffect)(() => {
		if (!restored || !user || !ready || lastRestored.current === restored.id) return;
		lastRestored.current = restored.id;
		if (request.current === restored.id) return;
		request.current = restored.id;
		const saved = world.stories.find((entry) => entry.id === restored.story_id);
		if (saved && restored.status === "saved") {
			savedPosition.current = {
				scene: Math.min(restored.scene, saved.scenes.length - 1),
				elapsed: restored.elapsed
			};
			setStory(saved);
			setMode("resume");
		} else if (restored.status === "running") setMode("creating");
		else if (restored.status === "pending") setMode("resume");
	}, [
		restored,
		user,
		ready,
		world.stories
	]);
	(0, import_react.useEffect)(() => {
		if (mode !== "handoff") return;
		const timer = setTimeout(() => {
			finishHandoff.current();
		}, HANDOFF_SAFETY_MS);
		return () => clearTimeout(timer);
	}, [mode]);
	(0, import_react.useEffect)(() => {
		if (mode !== "creating" || !restored || restored.status !== "running") return;
		if (startedRequest.current === restored.id) return;
		let cancelled = false;
		const timer = setInterval(() => {
			restore().then(async (result) => {
				if (cancelled || !result || result.id !== request.current) return;
				if (result.status === "saved" && result.story_id) {
					const cloud = await refresh();
					if (cancelled) return;
					if (cloud) replaceUniverse(cloud);
					const saved = cloud?.stories.find((entry) => entry.id === result.story_id);
					if (saved) {
						savedPosition.current = {
							scene: Math.min(result.scene, saved.scenes.length - 1),
							elapsed: result.elapsed
						};
						setStory(saved);
						setMode("resume");
					}
				} else if (result.status === "error") {
					setMode("idle");
					setNotice("Создание этой сказки не завершилось. Мир сохранён; повторного запуска не было.");
				}
			}).catch(() => {});
		}, 4e3);
		return () => {
			cancelled = true;
			clearInterval(timer);
		};
	}, [
		mode,
		restored,
		restore,
		refresh
	]);
	(0, import_react.useEffect)(() => {
		if (!story || mode !== "story") return;
		const timer = setInterval(() => persistPosition(), 5e3);
		return () => {
			clearInterval(timer);
			persistPosition();
		};
	}, [story, mode]);
	(0, import_react.useEffect)(() => {
		if (narration.status === "error") {
			pausedRef.current = true;
			setPaused(true);
			persistPosition();
			soundscape.stop();
		}
		if (narration.status === "paused") persistPosition();
		if (narration.status === "ended") {
			playbackOutcome.current = "completed";
			leave.current("sleep");
		}
	}, [narration.status]);
	function cancelHold() {
		gate.cancel();
		setHolding(false);
		pointer.current = null;
	}
	function resume() {
		pausedRef.current = false;
		setPaused(false);
		setNotice(null);
		resetAudio();
		soundscape.stop();
		narration.unlock();
		thinking.unlock();
		soundscape.unlock();
		if (mode === "resume") {
			if (story) {
				setMode("story");
				narration.start(story, savedPosition.current.scene, savedPosition.current.elapsed);
			} else if (request.current) prepare.current(request.current);
		} else if (mode === "story") narration.resume();
		else if (mode === "idle") {
			if (!ready || !user) return;
			voice.start();
		}
	}
	function toggle() {
		if (suppression.current) {
			suppression.current = false;
			return;
		}
		if (mode === "story") {
			soundscape.unlock();
			narration.toggle();
			return;
		}
		if (mode === "resume") {
			soundscape.unlock();
			if (story) {
				setMode("story");
				narration.start(story, savedPosition.current.scene, savedPosition.current.elapsed);
			} else if (request.current) prepare.current(request.current);
			return;
		}
		if (mode === "creating" || mode === "handoff") {
			leave.current();
			return;
		}
		if (voice.playbackBlocked) {
			voice.resumePlayback();
			return;
		}
		if (voice.status === "connecting") return;
		if (active) {
			setTransitionMusic(false);
			voice.stop();
			return;
		}
		if (voice.status === "stopping") return;
		if (!ready || !user) {
			setNotice("Родителю нужно войти через замочек, чтобы Морфей мог запоминать разговоры.");
			return;
		}
		setNotice(null);
		setMode("idle");
		narration.unlock();
		thinking.unlock();
		soundscape.unlock();
		voice.start();
	}
	const navigate = useNavigate();
	const router = useRouter();
	const label = mode === "resume" ? story ? "Продолжить сказку" : "Продолжить подготовку сказки" : mode === "story" ? narration.status === "playing" || narration.status === "buffering" ? "Пауза сказки" : "Продолжить сказку" : SPHERE_LABELS[state];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "sphere-screen",
		"data-state": state,
		"data-mode": mode,
		"data-holding": holding,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "sphere-content",
				inert: paused || mode === "resume",
				"aria-hidden": paused || mode === "resume" ? true : void 0,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "sr-only",
						children: "Морфей — живой сказочный друг"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "app-atmosphere",
						"aria-hidden": "true"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientOnly, { fallback: placeholder }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "sphere",
						className: "sphere-touch",
						"aria-label": voice.playbackBlocked && mode === "idle" ? "Включить голос Морфея" : label,
						"aria-pressed": mode === "story" ? narration.status === "playing" : active,
						disabled: voice.status === "stopping" && mode === "idle",
						onClick: toggle,
						onContextMenu: (event) => event.preventDefault(),
						onPointerDown: (event) => {
							if (mode !== "story" || !event.isPrimary || event.button !== 0) return;
							pointer.current = event.pointerId;
							suppression.current = false;
							event.currentTarget.setPointerCapture(event.pointerId);
							setHolding(true);
							gate.start();
						},
						onPointerMove: (event) => {
							if (pointer.current !== event.pointerId) return;
							const rect = event.currentTarget.getBoundingClientRect();
							if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
								suppression.current = true;
								cancelHold();
							}
						},
						onPointerUp: cancelHold,
						onPointerCancel: () => {
							suppression.current = true;
							cancelHold();
						},
						onLostPointerCapture: cancelHold,
						onBlur: cancelHold,
						onKeyDown: (event) => {
							if (mode === "story" && [" ", "Enter"].includes(event.key)) {
								event.preventDefault();
								if (!event.repeat) {
									suppression.current = false;
									setHolding(true);
									gate.start();
								}
							}
						},
						onKeyUp: (event) => {
							if (mode === "story" && [" ", "Enter"].includes(event.key)) {
								event.preventDefault();
								cancelHold();
								toggle();
							}
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("audio", {
						ref: voice.audioRef,
						autoPlay: true,
						playsInline: true,
						className: "sr-only"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("audio", {
						ref: narration.audioRef,
						crossOrigin: "anonymous",
						playsInline: true,
						preload: "auto",
						className: "sr-only"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ParentLock, {
						onHoldStart: () => {
							if (ready && user) router.preloadRoute({ to: "/parent" }).catch(() => void 0);
						},
						onOpen: () => {
							version.current++;
							pending.current = null;
							waitingGreeting.current = false;
							preparedStory.current = null;
							pausedRef.current = false;
							setPaused(false);
							persistPosition();
							narration.stop();
							setTransitionMusic(false);
							voice.stop();
							soundscape.stop();
							if (ready) navigate({ to: user ? "/parent" : "/auth" });
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "sphere-status",
						"aria-hidden": "true",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, {
							mode: "wait",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(motion.span, {
								initial: {
									opacity: 0,
									y: reducedMotion ? 0 : 5
								},
								animate: {
									opacity: 1,
									y: 0
								},
								exit: {
									opacity: 0,
									y: reducedMotion ? 0 : -5
								},
								transition: { duration: reducedMotion ? 0 : .5 },
								className: "sphere-status-pill",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: state !== "resting" && state !== "sleeping" ? "status-wave" : "",
									children: mode === "creating" ? "В пути" : waking ? "Просыпаюсь" : state === "speaking" ? "Говорю" : state === "listening" ? "Слушаю" : state === "thinking" ? "Думаю" : state === "sleeping" ? "Сплю" : ""
								})
							}, mode === "creating" ? "В пути" : waking ? "Просыпаюсь" : state)
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "sr-only",
						role: "status",
						"aria-live": "polite",
						children: mode === "story" && narration.status === "paused" || mode === "resume" && story ? "Сказка на паузе" : state === "sleeping" ? "Морфей спит. Микрофон выключен" : state === "listening" ? "Морфей слушает" : state === "speaking" ? "Морфей говорит" : state === "thinking" ? "Морфей думает" : "Морфей отдыхает"
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AnimatePresence, { children: (paused || mode === "resume") && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(motion.div, {
				className: "sphere-pause",
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "sphere-pause-title",
				"aria-describedby": "sphere-pause-note",
				initial: { opacity: 0 },
				animate: { opacity: 1 },
				exit: { opacity: 0 },
				transition: { duration: reducedMotion ? 0 : .45 },
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: "sphere-pause-title",
						className: "sphere-pause-title",
						children: "Связь приостановлена"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						id: "sphere-pause-note",
						className: "sphere-pause-note",
						children: narration.status === "error" ? "Озвучка прервалась. Можно один раз попробовать озвучить эту часть снова — это дополнительная платная попытка. Текст сказки сохранён." : "Нажмите «Продолжить», чтобы вернуться к вечеру."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "sphere",
						className: "sphere-pause-button",
						autoFocus: true,
						onClick: () => {
							if (narration.status !== "error") {
								resume();
								return;
							}
							pausedRef.current = false;
							setPaused(false);
							resetAudio();
							narration.retry();
						},
						children: narration.status === "error" ? "Попробовать озвучить снова" : "Продолжить"
					}),
					story && !story.id.startsWith("early:") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: "sphere",
						className: "sphere-pause-button",
						onClick: async () => {
							try {
								await save({ data: {
									storyId: story.id,
									scene: mode === "resume" ? savedPosition.current.scene : narration.scene,
									elapsed: mode === "resume" ? savedPosition.current.elapsed : narration.positionRef.current.elapsed,
									finished: true,
									playbackOutcome: "stopped"
								} });
								leave.current();
							} catch {
								setNotice("Не удалось завершить сказку. Проверьте связь и попробуйте снова.");
							}
						},
						children: "Завершить сказку"
					}),
					notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "alert",
						className: "sphere-pause-note",
						children: notice
					})
				]
			}, "pause") }),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "sphere-error",
				role: "alert",
				children: error
			}),
			(voice.playbackBlocked || narration.blocked) && !error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "sphere-error",
				role: "status",
				children: "Коснитесь Морфея, чтобы включить голос."
			})
		]
	});
}
function Dashboard() {
	const { userId } = Route.useRouteContext();
	const { data } = useSuspenseQuery(sphereStoryQuery(userId));
	const { data: interrupted } = useSuspenseQuery(interruptedEveningQuery(userId));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SphereExperience, {
		restored: data,
		interruptedTalk: interrupted
	});
}
//#endregion
export { Dashboard as component };
