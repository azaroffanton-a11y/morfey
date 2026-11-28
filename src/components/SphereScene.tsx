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

  const float PI = 3.14159265;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  // One translucent blade growing out of the core: x = soft body, y = bright contour.
  vec2 blade(vec2 p, float angle, float len, float width, float bend) {
    p = rot(angle) * p;
    float t = (p.x + len * .12) / len;
    float along = clamp(t, 0.0, 1.0);
    p.y += bend * sin(along * PI) * len;
    float w = width * pow(sin(along * PI), .62);
    float dd = abs(p.y) - w;
    float ends = smoothstep(0.0, .06, t) * smoothstep(1.0, .93, t);
    float body = smoothstep(.015, -.05, dd) * ends;
    body *= .28 + .72 * smoothstep(-w, w, p.y);
    float contour = (.007 / (abs(dd) + .007)) * ends;
    return vec2(body, contour * contour);
  }

  // Cyclic walk through the brand hues; neighbours blend, opposites never mix to grey.
  vec3 palette(float h) {
    h = fract(h) * 3.0;
    return h < 1.0 ? mix(jade, mist, h) : h < 2.0 ? mix(mist, gold, h - 1.0) : mix(gold, jade, h - 2.0);
  }

  void main() {
    vec2 p = (gl_FragCoord.xy - resolution * vec2(.5, .54)) / radius;
    float calm = 1.0 - storytelling * .45;
    float scale = 1.0 + listening * .07 - thinking * .07 - sleeping * .16
      + mix(.03, .012, sleeping) * sin(breath) + energy * (.05 + speaking * .07);
    p /= scale;
    float d0 = length(p);
    if (d0 > 1.75) discard;
    float angle0 = atan(p.y, p.x);

    // Liquid drift, plus a vortex while thinking.
    p += .05 * (1.0 + energy * 1.4) * vec2(sin(p.y * 3.1 + flow * .7), cos(p.x * 2.7 - flow * .6));
    p = rot(thinking * 1.5 * (1.0 - smoothstep(0.0, 1.1, d0)) * sin(flow * .35)) * p;
    float d = length(p);
    float angle = atan(p.y, p.x);

    float open = 1.0 + listening * .2 + speaking * energy * .3 + storytelling * .08
      - thinking * .12 - sleeping * .42 + energy * .22;
    float broad = 1.0 + listening * .3 + storytelling * .25 - thinking * .4 - sleeping * .2;

    vec3 col = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      float f = float(i);
      float a = f * 1.0472 + spin + .55 * sin(flow * .19 + f * 1.7);
      float len = (.66 + .2 * sin(flow * .31 + f * 2.3)) * open;
      float width = (.2 + .075 * sin(flow * .27 + f * 1.3)) * broad
        + energy * .035 * sin(flow * 5.0 + f * 2.0);
      float bend = .26 * sin(flow * .37 + f * 1.1) + thinking * .22;
      vec2 b = blade(p, a, len, max(width, .04), bend);
      float hue = f / 6.0 + flow * .021 + d * .3 + .12 * sin(flow * .11 + f * 2.4)
        + speaking * .12 + mood * storytelling * .15;
      vec3 tint = palette(hue);
      tint = mix(tint, mist, thinking * .4);
      tint = mix(tint, jade, listening * .4);
      col += tint * b.x * (.58 + energy * .4);
      col += mix(tint, pearl, .45) * b.y * (.26 + energy * .25);
    }

    // Flowing wave lines through the core.
    for (int j = 0; j < 5; j++) {
      float f = float(j);
      vec2 q = rot(-spin * .7 + f * 1.257 + .3 * sin(flow * .13 + f)) * p;
      float env = smoothstep(1.05, .2, abs(q.x));
      float amp = (.1 + .07 * sin(flow * .23 + f * 1.9) + energy * (.16 + listening * .22)) * env;
      float y = amp * sin(q.x * (3.0 + f * .7) + flow * (.5 + f * .13) + f * 2.0);
      float line = .0045 / (abs(q.y - y) + .0045);
      vec3 tint = palette(f * .2 + q.x * .22 + flow * .03);
      col += mix(tint, pearl, .35) * line * line * env * (.5 + energy * .7 + listening * .25);
    }

    // Slow tilted orbits.
    for (int k = 0; k < 3; k++) {
      float f = float(k);
      vec2 q = rot(spin * 1.3 + f * 2.094) * p;
      float squash = .34 + .22 * sin(flow * .17 + f * 2.2);
      q.y /= squash;
      float r = (.72 + .1 * sin(flow * .21 + f)) * open;
      float ring = .006 / (abs(length(q) - r) * squash + .006);
      col += mix(mist, jade, .5 + .5 * sin(angle + f * 2.0 + flow * .3)) * ring * ring
        * (.2 + thinking * .35 + storytelling * .12);
    }

    // Speech ripples and one-off story pulses.
    float ripple = fract(flow * .22);
    col += mix(jade, gold, .6) * exp(-pow(d - ripple * 1.05, 2.0) * 110.0) * (1.0 - ripple)
      * speaking * (.1 + energy * .55);
    col += mix(jade, gold, .65) * exp(-pow(d - (1.0 - eventPulse * 1.8), 2.0) * 70.0) * eventPulse * .3;

    // Everything dissolves before the membrane.
    col *= smoothstep(1.22, .72, d);

    // Luminous core with a faint star flare.
    float coreGain = .75 + speaking * energy * .7 + thinking * .15 + listening * energy * .35
      + .08 * sin(breath * 2.0);
    col += pearl * exp(-d * d * 46.0) * coreGain * 1.5;
    col += mix(pearl, jade, .45) * exp(-d * d * 7.0) * coreGain * .3;
    col += pearl * exp(-abs(p.x * p.y) * 140.0) * exp(-d * 5.5) * coreGain * .22;

    // Barely-there living membrane and outer aura instead of a solid ball.
    float edge = 1.0 + .022 * sin(angle0 * 3.0 + flow * .4) + .014 * sin(angle0 * 5.0 - flow * .3)
      + energy * .025 * sin(angle0 * 7.0 + flow * 2.0);
    float rim = exp(-abs(d0 - edge) * 85.0);
    vec3 rimTint = palette(angle0 / 6.2832 + flow * .02);
    col += rimTint * rim * (.06 + energy * .08 + listening * .05);
    col += rimTint * exp(-max(d0 - edge, 0.0) * 9.0) * smoothstep(.7, 1.0, d0) * (.035 + energy * .04);

    col = mix(col, (col * .35 + sleepColor * dot(col, vec3(.3)) * .9) * .55, sleeping);
    col *= calm * .25 + .75;
    col = 1.0 - exp(-col * 1.35);
    col *= smoothstep(1.75, 1.3, d0);
    float alpha = clamp(max(col.r, max(col.g, col.b)) * 1.15, 0.0, 1.0);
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
      // The shader writes premultiplied light, so overlapping ribbons add up.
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
        // Integrate phases so a change of state never makes the ribbons jump.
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
