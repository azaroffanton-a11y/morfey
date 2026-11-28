import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { SphereState } from "@/lib/sphere-state";

const vertexShader = `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragmentShader = `
  precision highp float;
  uniform vec2 resolution;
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

  // A translucent silk petal rooted in the core. No contour: one edge is a bright
  // crest that falls off across the sheet, so it reads as a folded surface.
  // Returns light, position along the petal and position across it.
  vec3 petal(vec2 q, float angle, float len, float width, float bend) {
    q = rot(-angle) * q;
    float t = q.x / len;
    float along = clamp(t, 0.0, 1.0);
    q.y += bend * sin(along * PI) * len;
    float w = width * pow(sin(along * PI), .55);
    float dd = abs(q.y) - w;
    float body = smoothstep(.018, -.05, dd);
    float ends = smoothstep(.1, .42, t) * smoothstep(1.04, .84, t);
    float across = clamp((q.y + w) / max(2.0 * w, 1e-3), 0.0, 1.0);
    float sheen = mix(.1, 1.0, pow(across, 1.7));
    return vec3(body * ends * sheen * (.45 + .55 * along), along, across);
  }

  float hash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }

  // One sheet of bubble film peeling off the wall: x is the distance outward from its
  // inner crest, lift is how far it has left the rim. Sharp crest, silk fill, fine grain.
  float film(float x, float lift, float px) {
    float crest = exp(-pow(x / (1.4 * px + .004), 2.0));
    float fill = smoothstep(-px, px, x) * exp(-x * 6.5);
    float grain = .9 + .1 * sin(x / px * 1.15);
    float halo = (1.0 - smoothstep(-px, px, x)) * exp(x * 26.0) * .3;
    return (crest * .5 + fill * grain * .8 + halo) * lift;
  }

  void main() {
    vec2 p0 = (gl_FragCoord.xy - resolution * vec2(.5, .54)) / radius;
    float scale = 1.0 + listening * .05 - thinking * .04 - sleeping * .1
      + mix(.022, .01, sleeping) * sin(breath) + energy * (.03 + speaking * .04);
    p0 /= scale;
    float r = length(p0);
    if (r > 1.7) discard;

    // True ball: height of the front hemisphere under this pixel, with a crisp edge.
    float inside = smoothstep(1.0, 1.0 - 3.0 / radius, r);
    float z = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = vec3(p0, z);
    float ang = atan(p0.y, p0.x);
    float fres = pow(1.0 - z, 3.0);

    // Looking into glass: the interior bulges toward the viewer and compresses at the limb.
    vec2 p = p0 * (1.0 + .55 * (1.0 - z));
    p += .05 * (1.0 + energy * 1.2) * vec2(sin(p.y * 2.6 + flow * .55), cos(p.x * 2.3 - flow * .47));
    p += .022 * vec2(sin(p.y * 5.1 - flow * .8 + 1.7), cos(p.x * 4.7 + flow * .7));
    float d = length(p);
    // Thinking twists the petals into a slow vortex.
    p = rot(thinking * (.9 * d + .5 * sin(flow * .3) * (1.0 - smoothstep(0.0, 1.2, d)))) * p;

    float open = 1.0 + listening * .14 + speaking * energy * .26 + storytelling * .06
      - thinking * .14 - sleeping * .45 + energy * .14;
    float broad = 1.0 + listening * .2 + storytelling * .15 - thinking * .28 - sleeping * .15;

    vec3 col = vec3(0.0);

    // Deep, slow colour wash behind the petals: gives the ball an inside.
    vec2 pd = p0 * (1.0 + .18 * (1.0 - z));
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float a = f * 2.094 - spin * .6 + .6 * sin(flow * .11 + f * 2.1);
      vec2 c = vec2(cos(a), sin(a)) * (.46 + .12 * sin(flow * .17 + f * 1.3)) * open;
      vec2 q = pd - c;
      col += palette(f / 3.0 + .45 + flow * .013 + mood * storytelling * .15)
        * exp(-dot(q, q) * 3.8) * .2;
    }

    // Five flowing petals, additive, so overlaps bloom into new hues.
    for (int i = 0; i < 5; i++) {
      float f = float(i);
      float a = f * 1.2566 + spin + .5 * sin(flow * .19 + f * 1.7);
      float len = (1.04 + .16 * sin(flow * .31 + f * 2.3)) * open;
      float width = (.34 + .09 * sin(flow * .27 + f * 1.3)) * broad
        + energy * .03 * sin(flow * 4.0 + f * 2.0);
      float bend = .3 * sin(flow * .23 + f * 1.1) + thinking * .18;
      vec3 pt = petal(p, a, len, max(width, .08), bend);
      float b = pt.x;
      // The hue travels along and across each sheet, so one petal holds a whole gradient.
      float hue = f / 5.0 + flow * .021 + pt.y * .34 + pt.z * .2
        + .1 * sin(flow * .09 + f * 2.4) + speaking * .1 + mood * storytelling * .15;
      vec3 tint = palette(hue);
      tint = mix(tint, mist, thinking * .3);
      tint = mix(tint, jade, listening * .3);
      col += tint * b * (1.0 + energy * .45);
    }

    // Voice moves through the light as soft swells of density, never as rings.
    col *= 1.0 + speaking * (.08 + energy * .45) * sin(d * 7.0 - flow * 2.6);
    col *= 1.0 + eventPulse * .6 * exp(-pow(d - (1.0 - eventPulse) * .9, 2.0) * 7.0);

    // Volume: light is fullest facing the viewer and sinks toward the limb,
    // then flares where a petal reaches the glass wall, tying petals and shell together.
    col *= mix(.4, 1.0, z);
    col += col * fres * 2.6;
    col *= inside;

    // Dark void: the centre stays deep night, petals drift around it like an aurora.
    col *= mix(.1, 1.0, smoothstep(.04, .5, r));

    // Stardust: sparse drifting motes that appear while a story is told.
    vec2 sg = rot(spin * .35 + .5) * p0 * 6.5;
    vec2 cell = floor(sg);
    float seed = hash(cell);
    vec2 sf = fract(sg) - .5 - (vec2(hash(cell + 3.1), hash(cell + 7.7)) - .5) * .85;
    float mote = step(.7, seed) * exp(-dot(sf, sf) * 260.0)
      * pow(.5 + .5 * sin(flow * .9 + seed * 40.0), 2.0);
    col += mix(pearl, palette(seed * 5.0), .55) * mote * storytelling * .75 * inside * z;

    // Bubble shell. A hair-thin limb, then two sheets of film that peel off the wall
    // and float inward; the voice travels around them as a ripple.
    float px = 1.0 / radius;
    float voice = (speaking * .9 + listening * .6) * energy;
    float ripple = voice * .022 * sin(ang * 9.0 - flow * 3.2)
      + eventPulse * .02 * sin(ang * 5.0 + flow * 2.0);
    float calmFilm = 1.0 - sleeping * .55 - thinking * .25;
    float w1 = sin(ang * 2.0 + flow * .13 + .4) * sin(ang * 3.0 - flow * .1 + 1.9);
    float w2 = sin(ang * 3.0 - flow * .11 + 2.6) * sin(ang - flow * .07 + .8);
    float depth1 = .012 + (.1 + listening * .03) * smoothstep(-.15, 1.0, w1) * calmFilm + ripple;
    float depth2 = .02 + (.17 + storytelling * .03) * smoothstep(.0, 1.0, w2) * calmFilm - ripple * .7;
    float lift1 = smoothstep(.016, .06, depth1);
    float lift2 = smoothstep(.024, .08, depth2);
    vec3 film1 = mix(jade, indigo, .5 + .5 * sin(ang + flow * .08 + 1.0));
    vec3 film2 = mix(mist, mix(indigo, gold, .35), .5 + .5 * sin(ang * 2.0 - flow * .06));
    float filmGain = .55 + energy * .35 + listening * .2 + speaking * .12;
    col += film2 * film(r - (1.0 - depth2), lift2, px) * filmGain * .8 * inside;
    col += mix(film1, pearl, .12) * film(r - (1.0 - depth1), lift1, px) * filmGain * inside;

    // Where a petal reaches the film it lights the wall with its own colour.
    vec3 rimTint = mix(jade, palette(ang / 6.2832 + flow * .015 + .05), .35);
    float lit = .5 + .5 * dot(normalize(p0 + 1e-4), normalize(vec2(-.6, .8)));
    float rimW = .5 + .5 * pow(lit, 1.5) + .45 * pow(1.0 - lit, 3.0);
    float rimGain = .75 + energy * .3 + listening * .2;
    col += rimTint * pow(1.0 - z, 5.0) * rimW * rimGain * .5 * inside;
    col += mix(rimTint, pearl, .35) * exp(-pow((r - (1.0 - 2.2 * px)) / (1.5 * px), 2.0))
      * rimW * rimGain * 1.5 * inside;
    vec3 keyLight = normalize(vec3(-.5, .62, .6));
    col += pearl * pow(max(dot(n, keyLight), 0.0), 9.0) * .014 * inside;
    col += mist * pow(max(dot(n, normalize(vec3(.6, -.66, .3))), 0.0), 5.0) * fres * .6 * inside;
    col += rimTint * exp(-max(r - 1.0, 0.0) * 11.0) * (1.0 - inside) * rimW
      * (.06 + energy * .07 + listening * .04);

    col = mix(col, (col * .35 + sleepColor * dot(col, vec3(.3)) * .9) * .55, sleeping);
    col *= .82 + .18 * (1.0 - storytelling * .45);
    col = 1.0 - exp(-col * 1.35);
    col *= smoothstep(1.7, 1.25, r);

    // Smoked glass body keeps the ball tangible where no light passes.
    float bodyAlpha = inside * (.58 + .25 * fres);
    vec3 body = (sleepColor * .16 + indigo * .035) * (.25 + .75 * z);
    col += body * bodyAlpha * (1.0 - max(col.r, max(col.g, col.b)));
    float alpha = clamp(max(max(col.r, max(col.g, col.b)) * 1.15, bodyAlpha), 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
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
}: {
  state: SphereState;
  level: { current: number };
  pulse: { current: number };
  storytelling?: boolean;
  mood?: string;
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
        ((button?.getBoundingClientRect().width ?? 300) / 2) * renderer.getPixelRatio();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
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
        // Integrate phases so a change of state never makes the petals jump.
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
      }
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
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div ref={root} className="sphere-scene" data-state={state} aria-hidden="true">
      <div className="sphere-fallback" />
    </div>
  );
}
