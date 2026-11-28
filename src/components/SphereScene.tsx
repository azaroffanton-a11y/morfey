import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { SphereState } from "@/lib/sphere-state";

const vertexShader = `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragmentShader = `
  precision highp float;
  uniform vec2 resolution;
  uniform float compact;
  uniform float radius;
  uniform float spin;
  uniform float flow;
  uniform float energy;
  uniform float eventPulse;
  uniform float listening;
  uniform float thinking;
  uniform float speaking;
  uniform float sleeping;
  uniform float breath;
  uniform float storytelling;
  uniform float mood;
  uniform float time;
  uniform vec2 touch;
  uniform float touchGain;
  uniform vec3 pearl;
  uniform vec3 jade;
  uniform vec3 gold;
  uniform vec3 mist;
  uniform vec3 sleepColor;
  uniform vec3 indigo;

  const float PI = 3.14159265;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  // Cyclic walk through the brand hues; neighbours blend, opposites never mix to grey.
  vec3 palette(float h) {
    h = fract(h) * 4.0;
    vec3 c = h < 1.0 ? mix(jade, indigo, h) : h < 2.0 ? mix(indigo, mist, h - 1.0)
      : h < 3.0 ? mix(mist, gold, h - 2.0) : mix(gold, jade, h - 3.0);
    // Deepen the hue so additive overlaps stay coloured instead of washing out.
    return max(mix(vec3(dot(c, vec3(.333))), c, 1.5), 0.0);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  // One layer of sparse light points: x = brightness, y = the point's own seed.
  // Each point wanders on its own small path and flickers on incommensurate phases.
  vec2 sparkle(vec2 uv, float t, float keep, float size, float wander, float sharp) {
    vec2 cell = floor(uv);
    float seed = hash(cell);
    float depth = hash(cell + 47.3);
    float phase = t * mix(.6, 1.35, seed) + seed * 61.0;
    vec2 centre = .3 + .4 * vec2(hash(cell + 13.7), hash(cell + 29.1))
      + wander * vec2(sin(phase * .37 + depth * 9.0), cos(phase * .29 + seed * 17.0));
    vec2 delta = fract(uv) - centre;
    float s = size * mix(.6, 1.3, depth);
    float dd = dot(delta, delta) / (s * s);
    float flicker = .5 + .5 * sin(phase + 1.8 * sin(phase * .43 + depth * 11.0));
    float twinkle = .12 + .88 * pow(flicker, sharp);
    return vec2((exp(-dd) + exp(-dd / 10.0) * .12) * twinkle * step(keep, seed), seed);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  // One occasional shooting star: a short tapering trail that swells and melts away.
  // Each cycle picks its own moment, place and heading, and some cycles stay empty.
  float meteor(vec2 s, float period, float salt) {
    const float dur = .95;
    float n = floor(time / period);
    float h1 = hash(vec2(n, salt));
    float h2 = hash(vec2(n + 3.7, salt * 1.9));
    float h3 = hash(vec2(salt, n + 9.1));
    float h4 = hash(vec2(n + 5.3, salt + 2.1));
    float t = time - n * period - .6 - h1 * (period - dur - .8);
    if (t < 0.0 || t > dur || h3 < .25) return 0.0;
    float k = t / dur;
    vec2 from = (vec2(.12 + .76 * h2, .52 + .36 * h4) - vec2(.5, .54)) * resolution / radius;
    vec2 dir = normalize(vec2((h3 > .62 ? 1.0 : -1.0) * (.7 + .5 * h4), -(.35 + .45 * h2)));
    vec2 q = s - from - dir * 2.4 * t;
    float along = dot(q, -dir);
    float across = dot(q, vec2(-dir.y, dir.x));
    float len = .08 + .7 * smoothstep(0.0, .3, k);
    float tail = step(0.0, along) * clamp(1.0 - along / len, 0.0, 1.0);
    float w = mix(.004, .013, tail);
    float light = tail * tail * exp(-across * across / (w * w)) * .8 + exp(-dot(q, q) / .0004);
    return light * smoothstep(0.0, .15, k) * (1.0 - smoothstep(.5, 1.0, k));
  }

  // The sky behind the ball: three depths of stars that flare rarely and each on its own,
  // a barely visible drifting nebula and an occasional shooting star. The nebula lives in
  // a middle band and is exactly zero toward the top and bottom of the screen, so the
  // phone's system areas keep the plain page colour.
  vec3 backdrop(vec2 s) {
    float v = gl_FragCoord.y / resolution.y;
    float len = length(s);
    // The glass bends the sky around it: stars close to the limb are drawn toward it.
    vec2 b = s * (1.0 - .16 * exp(-max(len - 1.0, 0.0) * 3.5));
    // Layers shift by different amounts under a finger: near stars move more than far ones.
    vec2 lean = touch * touchGain;
    float calm = 1.0 - sleeping * .4;
    float gate = smoothstep(1.03, 1.24, len);
    float edge = smoothstep(0.0, .035, v) * (1.0 - smoothstep(.965, 1.0, v));

    vec2 dust = sparkle(b * 5.3 + 3.7 + lean * .02, time * .4, .86, .034, 0.0, 4.0);
    vec2 mid = sparkle(b * 3.1 + 7.3 + lean * .045, time * .55, .81, .02, 0.0, 9.0);
    vec2 near = sparkle(b * 1.7 + 21.7 + lean * .08, time * .7, .82, .0135, 0.0, 12.0);
    vec3 col = mix(palette(dust.y * 5.0), pearl, .55) * dust.x * .34;
    col += mix(palette(mid.y * 3.0), pearl, .7) * mid.x * .9;
    col += mix(palette(near.y * 7.0 + .2), pearl, .6) * near.x * 1.25;
    float fall = meteor(s, 13.0, 1.3) + meteor(s, 21.0, 4.7);
    col += mix(pearl, palette(floor(time / 13.0) * .37), .22) * fall * .85;
    col *= gate * edge * calm;

    vec2 np = b * .42 + vec2(time * .006, -time * .004);
    float density = vnoise(np) * .6 + vnoise(np * 2.1 + 5.2) * .3 + vnoise(np * 4.3 - 2.7) * .1;
    // Ragged, slow fade so the cloud never ends in a straight line; zero outside 10%..90%.
    float ragged = (vnoise(np * 1.7 + 3.1) - .5) * .12;
    float band = smoothstep(.16, .44, v + ragged) * (1.0 - smoothstep(.56, .84, v + ragged));
    band *= band;
    float cloud = smoothstep(.4, .8, density) * band * smoothstep(1.0, 1.3, len);
    float hue = vnoise(np * .6 + 11.3) * 1.2 + time * .003 + storytelling * .12;
    vec3 nebula = palette(hue) * cloud * (.036 + .014 * storytelling) * (1.0 - sleeping * .5);
    // Dither only where the cloud is, so the faint gradient never bands and bare sky stays exact.
    nebula += (hash(gl_FragCoord.xy + 17.0) - .5) / 255.0 * min(1.0, cloud * 20.0);
    return col + max(nebula, 0.0);
  }

  // Broad northern-light curtains: drifting folds with a luminous lower veil,
  // not pointed petals or outlined ribbons. Fine vertical density adds depth.
  vec3 aurora(vec2 q, float angle, float seed, float width) {
    q = rot(-angle) * q;
    float fold = .26 * sin(q.x * 2.8 + flow * .19 + seed)
      + .12 * sin(q.x * 5.7 - flow * .24 + seed * 1.7);
    float height = q.y - fold - .18 * sin(seed + flow * .13);
    float across = height / width;
    float sheet = exp(-across * across * 2.8);
    float veil = exp(-pow((height - width * .38) / (width * 1.8), 2.0)) * .24;
    float folds = .7 + .18 * sin(q.x * 17.0 + sin(q.x * 5.0 + flow * .2) * 2.5 + seed)
      + .12 * sin(q.x * 31.0 - flow * .31 + seed * 2.0);
    float ends = exp(-pow(abs(q.x) / 1.1, 6.0));
    return vec3((sheet + veil) * folds * ends, q.x * .4 + .5, across * .22 + .5);
  }

  void main() {
    vec2 s0 = (gl_FragCoord.xy - resolution * vec2(.5, mix(.54, .5, compact))) / radius;
    vec3 sky = compact > .5 ? vec3(0.0) : backdrop(s0);
    vec2 p0 = s0;
    float scale = 1.0 + listening * .05 - thinking * .04 - sleeping * .1
      + mix(.022, .01, sleeping) * sin(breath) + energy * (.03 + speaking * .04);
    p0 /= scale;
    float r = length(p0);
    if (r > 2.3) {
      gl_FragColor = vec4(sky, 0.0);
      return;
    }

    // True ball: height of the front hemisphere under this pixel, with a crisp edge.
    float inside = smoothstep(1.0, 1.0 - 3.0 / radius, r);
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(p0, z);
    float ang = atan(p0.y, p0.x);
    float fres = pow(1.0 - z, 3.0);

    // Looking into glass: the interior bulges toward the viewer and compresses at the limb.
    // A finger on or beside the ball draws the light and dust toward it.
    vec2 tc = touch * min(1.0, .82 / max(length(touch), 1e-3));
    vec2 toTouch = tc - p0;
    float near = touchGain * exp(-dot(toTouch, toTouch) * 2.2);
    vec2 p = (p0 - toTouch * near * .32) * (1.0 + .55 * (1.0 - z));
    p += .05 * (1.0 + energy * 1.2) * vec2(sin(p.y * 2.6 + flow * .55), cos(p.x * 2.3 - flow * .47));
    p += .022 * vec2(sin(p.y * 5.1 - flow * .8 + 1.7), cos(p.x * 4.7 + flow * .7));
    float d = length(p);
    // Thinking twists the aurora into a slow vortex.
    p = rot(thinking * (.9 * d + .5 * sin(flow * .3) * (1.0 - smoothstep(0.0, 1.2, d)))) * p;

    float open = 1.0 + listening * .14 + speaking * energy * .26 + storytelling * .06
      - thinking * .14 - sleeping * .45 + energy * .14;
    float broad = 1.0 + listening * .2 + storytelling * .15 - thinking * .28 - sleeping * .15;

    vec3 col = vec3(0.0);

    // Deep, slow nebular colour wash behind the aurora.
    vec2 pd = p0 * (1.0 + .18 * (1.0 - z));
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float a = f * 2.094 - spin * .6 + .6 * sin(flow * .11 + f * 2.1);
      vec2 c = vec2(cos(a), sin(a)) * (.46 + .12 * sin(flow * .17 + f * 1.3)) * open;
      vec2 q = pd - c;
      col += palette(f / 3.0 + .45 + flow * .013 + mood * storytelling * .15)
        * exp(-dot(q, q) * 3.8) * .2;
    }

    // Four asymmetrical curtains fill the volume without a flower-like centre.
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      float a = -.35 + f * .67 + spin * .25 + .22 * sin(flow * .13 + f * 1.7);
      float width = (.17 + .045 * sin(flow * .21 + f * 1.3)) * broad + energy * .025;
      vec2 offset = vec2(.12 * sin(f * 2.3 + flow * .11), (f - 1.5) * .18);
      vec3 pt = aurora(p / open - offset, a, f * 2.4, max(width, .08));
      float b = pt.x;
      // Colour flows through folds, tying each veil to the inner glow and glass.
      float hue = f / 4.0 + flow * .021 + pt.y * .34 + pt.z * .2
        + .1 * sin(flow * .09 + f * 2.4) + speaking * .1 + mood * storytelling * .15;
      vec3 tint = palette(hue);
      tint = mix(tint, mist, thinking * .3);
      tint = mix(tint, jade, listening * .3);
      col += tint * b * (.95 + energy * .4);
      col += pearl * b * b * b * .07;
    }

    // Fixed stars deep in the glass, plus two layers of drifting dust carried by
    // the flow at different depths. Independent phases: never synchronised flashing.
    vec2 sp = p0 - toTouch * near * .25;
    vec2 carried = sp * (1.0 + .25 * (1.0 - z))
      + .05 * vec2(sin(sp.y * 3.1 + flow * .21), cos(sp.x * 2.7 - flow * .17));
    vec2 fixedStars = sparkle(sp * 8.0, flow, .72, .037, .03, 5.0);
    vec2 dustA = sparkle(rot(.4) * carried * 13.0 + vec2(flow * .3, flow * .19),
      flow * 1.3, .8, .042, .16, 3.0);
    vec2 dustB = sparkle(rot(-.9) * carried * 19.0 + vec2(-flow * .26, flow * .37),
      flow * 1.6, .84, .05, .18, 3.0);
    float starGate = smoothstep(1.0, .82, r) * (1.0 - sleeping * .65) * (1.0 + near * 2.0);
    col += mix(palette(fixedStars.y + flow * .009), pearl, .65) * fixedStars.x * 1.7 * starGate;
    col += mix(palette(dustA.y + flow * .011), pearl, .5) * dustA.x * .95 * starGate;
    col += mix(palette(dustB.y - flow * .008), pearl, .4) * dustB.x * .6 * starGate;
    col += palette(flow * .02 + .15) * near * near * .28;
    col += pearl * touchGain * exp(-dot(toTouch, toTouch) * 40.0) * .22;

    // Voice moves through the light as soft swells of density, never as rings.
    col *= 1.0 + speaking * (.08 + energy * .45) * sin(d * 7.0 - flow * 2.6);
    col *= 1.0 + eventPulse * .6 * exp(-pow(d - (1.0 - eventPulse) * .9, 2.0) * 7.0);

    // Volume: light is fullest facing the viewer and sinks toward the limb,
    // then flares where an aurora curtain reaches the glass wall.
    col *= mix(.4, 1.0, z);
    col += col * fres * 2.6;
    col *= inside;
    float reach = dot(col, vec3(.333));

    // Small white-hot core shining through the petals.
    float coreGain = .8 + speaking * energy * .7 + thinking * .15 + listening * energy * .35
      + .08 * sin(breath * 2.0);
    col += pearl * exp(-r * r * 130.0) * coreGain * 1.7 * inside;
    // Wide soft shafts of light leaving the core between the curtains; never lines.
    float shafts = pow(.5 + .5 * sin(ang * 5.0 + flow * .09 + 1.6 * sin(ang * 2.0 - flow * .05)), 3.0)
      * (.6 + .4 * sin(ang * 3.0 - flow * .07 + 2.0));
    col += mix(pearl, palette(ang / 6.2832 + flow * .012), .55) * shafts
      * exp(-r * 3.4) * smoothstep(.02, .22, r) * coreGain * .24 * inside;
    // Living inner glow: the sphere's own hues swirl around the core and bleed into the glass.
    vec2 g = p0 * (1.0 + .3 * (1.0 - z));
    float gr = length(g);
    float ga = atan(g.y, g.x);
    float swirl = ga / 6.2832 + flow * .03 + .18 * sin(gr * 3.0 - flow * .35)
      + .1 * sin(ga * 2.0 + flow * .21) + mood * storytelling * .15;
    float glowGain = (.75 + coreGain * .45) * (1.0 + .12 * sin(breath * 2.0 + gr * 2.0));
    col += palette(swirl) * exp(-gr * gr * 4.5) * .8 * glowGain * inside;
    col += palette(swirl + .5 + gr * .35 - flow * .017) * exp(-gr * gr * 1.7) * .34 * glowGain * inside;

    // Glass shell: a thin bright limb of uneven optical thickness, fresnel edge light,
    // a sharp highlight, a bounce reflection and a restrained aura.
    vec3 rimTint = mix(jade, palette(ang / 6.2832 + flow * .015 + .05), .5);
    float lit = .5 + .5 * dot(normalize(p0 + 1e-4), normalize(vec2(-.6, .8)));
    float rimW = .45 + .55 * pow(lit, 1.5) + .4 * pow(1.0 - lit, 3.0);
    float film = (.5 + .5 * sin(ang * 2.0 + flow * .12)) * (.5 + .5 * sin(ang * 3.0 - flow * .09 + 1.3));
    float rimGain = .6 + energy * .25 + listening * .15;
    col += rimTint * pow(1.0 - z, mix(4.2, 1.5, film)) * rimW * rimGain * (.6 + .5 * film) * inside;
    col += mix(rimTint, pearl, .3) * exp(-pow((r - .98) / mix(.008, .017, film), 2.0))
      * rimW * rimGain * (.45 + 1.1 * film) * inside;
    // Crystal dispersion: where light reaches the wall the limb splits it into a thin spectrum.
    float band = r + .006 * sin(ang * 2.0 + flow * .1);
    vec3 prism = vec3(exp(-pow((band - .962) / .013, 2.0)), exp(-pow((band - .975) / .013, 2.0)),
      exp(-pow((band - .988) / .013, 2.0)));
    col += prism * (.1 + reach * 1.4) * (.35 + .65 * film) * rimW * .5 * inside;
    vec3 keyLight = normalize(vec3(-.5, .62, .6));
    col += pearl * pow(max(dot(n, keyLight), 0.0), 110.0) * .32 * inside;
    col += pearl * pow(max(dot(n, keyLight), 0.0), 9.0) * .018 * inside;
    col += mist * pow(max(dot(n, normalize(vec3(.6, -.66, .3))), 0.0), 5.0) * fres * .8 * inside;
    col += rimTint * exp(-max(r - 1.0, 0.0) * 9.0) * (1.0 - inside) * rimW
      * (.07 + energy * .07 + listening * .04);
    // The ball lights the dark around it with a wide breathing haze in its own hues.
    col += palette(ang / 6.2832 + flow * .011 + .3) * exp(-max(r - 1.0, 0.0) * 2.6) * (1.0 - inside)
      * (.035 + .012 * sin(breath) + energy * .03 + touchGain * .012);

    col = mix(col, (col * .35 + sleepColor * dot(col, vec3(.3)) * .9) * .55, sleeping);
    col *= .82 + .18 * (1.0 - storytelling * .45);
    col = 1.0 - exp(-col * 1.35);
    col *= smoothstep(2.1, 1.3, r);
    // The ball's haze also ends before the top and bottom of the screen.
    float vy = gl_FragCoord.y / resolution.y;
    col *= mix(smoothstep(.1, .18, vy) * (1.0 - smoothstep(.82, .9, vy)), 1.0, inside);

    // Smoked glass body keeps the ball tangible where no light passes.
    float bodyAlpha = inside * (.58 + .25 * fres);
    vec3 body = (sleepColor * .16 + indigo * .035) * (.25 + .75 * z);
    col += body * bodyAlpha * (1.0 - max(col.r, max(col.g, col.b)));
    // Dither the faint haze so the dark gradient never bands; the bare backdrop stays untouched.
    float lightLevel = max(col.r, max(col.g, col.b));
    col = max(col + (hash(gl_FragCoord.xy) - .5) / 255.0 * min(1.0, lightLevel * 40.0), 0.0);
    float alpha = clamp(max(max(col.r, max(col.g, col.b)) * 1.15 * inside, bodyAlpha), 0.0, 1.0);
    // Haze and sky are pure added light: they never darken the page colour underneath.
    gl_FragColor = vec4(col + sky, alpha);
  }
`;

function tokenColor(element: HTMLElement, name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return new THREE.Vector3();
  context.fillStyle = getComputedStyle(element).getPropertyValue(name).trim();
  context.fillRect(0, 0, 1, 1);
  const pixels = context.getImageData(0, 0, 1, 1).data;
  return new THREE.Vector3((pixels[0] ?? 0) / 255, (pixels[1] ?? 0) / 255, (pixels[2] ?? 0) / 255);
}

export default function SphereScene({
  state,
  level,
  pulse,
  storytelling = false,
  mood = "calm",
  compact = false,
}: {
  state: SphereState;
  level: { current: number };
  pulse: { current: number };
  storytelling?: boolean;
  mood?: string;
  compact?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const currentState = useRef(state);
  currentState.current = state;
  const currentLevel = useRef(level);
  currentLevel.current = level;
  const currentPulse = useRef(pulse);
  currentPulse.current = pulse;
  const presentation = useRef({ storytelling, mood });
  presentation.current = { storytelling, mood };

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      host.dataset["fallback"] = "true";
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0, 0);
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");
    const uniforms = {
      resolution: { value: new THREE.Vector2() },
      compact: { value: compact ? 1 : 0 },
      radius: { value: 150 },
      spin: { value: 0 },
      flow: { value: 0 },
      energy: { value: 0 },
      eventPulse: { value: 0 },
      listening: { value: 0 },
      thinking: { value: 0 },
      speaking: { value: 0 },
      sleeping: { value: 0 },
      breath: { value: 0 },
      storytelling: { value: 0 },
      mood: { value: 0 },
      time: { value: 0 },
      touch: { value: new THREE.Vector2() },
      touchGain: { value: 0 },
      pearl: { value: tokenColor(host, "--sphere-core") },
      jade: { value: tokenColor(host, "--sphere-cyan") },
      gold: { value: tokenColor(host, "--sphere-rose") },
      mist: { value: tokenColor(host, "--sphere-violet") },
      sleepColor: { value: tokenColor(host, "--sphere-dream") },
      indigo: { value: tokenColor(host, "--sphere-indigo") },
    };
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      // The shader writes premultiplied light over a smoked-glass body.
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    scene.add(new THREE.Mesh(geometry, material));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function resize() {
      const bounds = host?.getBoundingClientRect();
      if (!bounds || !host) return;
      renderer.setSize(bounds.width, bounds.height);
      renderer.getDrawingBufferSize(uniforms.resolution.value);
      const button = host.parentElement?.querySelector(".sphere-touch");
      uniforms.radius.value =
        ((compact ? host.parentElement?.getBoundingClientRect().width ?? 60 : button?.getBoundingClientRect().width ?? 300) / 2) * renderer.getPixelRatio();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    // Presentation only: where a finger or cursor is, in sphere radii from the ball's centre.
    const finger = { x: 0, y: 0, pressed: false, movedAt: -1e9 };
    const track = (event: PointerEvent) => {
      const bounds = host.getBoundingClientRect();
      const perRadius = renderer.getPixelRatio() / uniforms.radius.value;
      finger.x = (event.clientX - bounds.left - bounds.width * 0.5) * perRadius;
      finger.y = (bounds.height * 0.46 - (event.clientY - bounds.top)) * perRadius;
      finger.movedAt = performance.now();
    };
    const press = (event: PointerEvent) => {
      finger.pressed = true;
      track(event);
    };
    const release = () => {
      finger.pressed = false;
    };
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    window.addEventListener("pointercancel", release, { passive: true });
    let frame = 0,
      last = 0,
      breath = 0;
    function animate(now: number) {
      frame = requestAnimationFrame(animate);
      if (document.hidden || now - last < 32) return;
      const delta = Math.min((now - last) / 1000, 0.06);
      last = now;
      const active = currentState.current;
      const sleeping = active === "sleeping";
      // Integrate phases instead of changing time multipliers: no jump on falling asleep.
      uniforms.sleeping.value +=
        ((sleeping ? 1 : 0) - uniforms.sleeping.value) * (1 - Math.exp(-delta / 1.8));
      const u = uniforms;
      const ease = 1 - Math.exp(-delta / 0.55);
      u.listening.value += ((active === "listening" ? 1 : 0) - u.listening.value) * ease;
      u.thinking.value += ((active === "thinking" ? 1 : 0) - u.thinking.value) * ease;
      u.speaking.value += ((active === "speaking" ? 1 : 0) - u.speaking.value) * ease;
      if (!motion.matches) {
        // Integrate phases so a change of state never makes the aurora jump.
        const awake = 1 - u.sleeping.value * 0.8;
        const calm = 1 - u.storytelling.value * 0.5;
        u.spin.value +=
          delta * (0.07 + u.thinking.value * 0.75 + u.listening.value * 0.06) * awake * calm;
        u.flow.value +=
          delta *
          (0.9 + u.thinking.value * 1.6 + u.speaking.value * 0.7 + u.energy.value * 2.2) *
          awake *
          calm;
        breath += delta * (0.65 + (Math.PI / 8 - 0.65) * u.sleeping.value);
        u.time.value += delta;
      }
      const touching =
        !motion.matches && !sleeping && (finger.pressed || now - finger.movedAt < 1400);
      if (u.touchGain.value < 0.02) u.touch.value.set(finger.x, finger.y);
      else u.touch.value.lerp(finger, 1 - Math.exp(-delta / 0.14));
      u.touchGain.value +=
        ((touching ? 1 : 0) - u.touchGain.value) * (1 - Math.exp(-delta / (touching ? 0.3 : 0.9)));
      uniforms.breath.value = breath;
      uniforms.storytelling.value +=
        ((presentation.current.storytelling ? 1 : 0) - uniforms.storytelling.value) * 0.035;
      const moodTarget =
        presentation.current.mood === "mystery"
          ? 0.3
          : presentation.current.mood === "adventure" || presentation.current.mood === "funny"
            ? 1
            : 0.1;
      uniforms.mood.value += (moodTarget - uniforms.mood.value) * 0.025;
      uniforms.energy.value +=
        ((motion.matches || sleeping ? 0 : currentLevel.current.current) - uniforms.energy.value) *
        0.16;
      uniforms.eventPulse.value = motion.matches || sleeping ? 0 : currentPulse.current.current;
      renderer.render(scene, camera);
      host?.setAttribute("data-scene-ready", "true");
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [compact]);

  return (
    <div ref={root} className="sphere-scene" data-state={state} aria-hidden="true">
      <div className="sphere-fallback" />
    </div>
  );
}
