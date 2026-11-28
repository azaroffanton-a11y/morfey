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

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  const mat2 OCTAVE = mat2(1.6, 1.2, -1.2, 1.6);
  float fbm(vec2 p) {
    float sum = 0.0, amp = .5;
    for (int i = 0; i < 4; i++) { sum += amp * noise(p); p = OCTAVE * p + 17.0; amp *= .5; }
    return sum;
  }

  // One layer of pin-sharp stars on a jittered grid; px is one device pixel in cell units.
  // Returns brightness and a per-star random for tint.
  vec2 stars(vec2 uv, float px, float t) {
    vec2 id = floor(uv), g = fract(uv) - .5;
    float h = hash(id);
    vec2 o = (vec2(hash(id + 3.7), hash(id + 9.1)) - .5) * .6;
    float dd = length(g - o);
    float w = 1.1 * px + .012 + .03 * step(.9, h);
    float twinkle = .5 + .5 * sin(t * (.7 + h * 2.6) + h * 40.0);
    float point = exp(-dd * dd / (w * w)) * (.35 + .65 * twinkle);
    float halo = exp(-dd * dd * 70.0) * .22 * step(.9, h) * twinkle;
    return vec2(step(.42, h) * (point * (.4 + .6 * h) + halo), h);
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
    // Thinking twists the aurora into a slow vortex.
    p = rot(thinking * (.9 * d + .5 * sin(flow * .3) * (1.0 - smoothstep(0.0, 1.2, d)))) * p;

    float open = 1.0 + listening * .14 + speaking * energy * .26 + storytelling * .06
      - thinking * .14 - sleeping * .45 + energy * .14;
    float broad = 1.0 + listening * .2 + storytelling * .15 - thinking * .28 - sleeping * .15;
    float story = mood * storytelling * .15;

    vec3 col = vec3(0.0);

    // Gradient nebulae deep in the ball: warped clouds whose hue follows their own folds.
    vec2 pd = rot(-spin * .35) * p0 * (1.0 + .18 * (1.0 - z));
    vec2 nq = pd * 1.45 + vec2(flow * .028, -flow * .019);
    vec2 warp = vec2(fbm(nq + 3.1), fbm(nq.yx * 1.1 + 7.7 - flow * .017));
    float cloud = fbm(nq + warp * (1.5 + energy * .6) + thinking * .5 * rot(d * 1.4) * warp);
    float wisp = fbm(nq * 2.1 - warp * 1.2 + 11.0);
    float nebHue = warp.x * .7 + cloud * .55 + flow * .011 + story;
    float depthFade = exp(-dot(pd, pd) * (.5 + sleeping * 1.6));
    col += palette(nebHue) * smoothstep(.3, .78, cloud) * .62 * depthFade;
    col += palette(nebHue + .42 + wisp * .3) * smoothstep(.42, .82, wisp) * .34 * depthFade;
    // Dust lanes: darker folds give the clouds body instead of an even haze.
    col *= mix(1.0, .45 + .55 * smoothstep(.25, .6, wisp), .7);

    // Two star fields at different depths drift against each other.
    float px = 1.0 / radius;
    vec2 sp = p0 * (1.0 + .3 * (1.0 - z));
    vec2 s1 = stars(rot(spin * .45) * sp * 7.0 + 31.0, px * 7.0, flow * .9);
    vec2 s2 = stars(rot(-spin * .3) * sp * 12.0 - 17.0, px * 12.0, flow * 1.2);
    float starGain = (.75 + storytelling * .45 + energy * .5 + listening * .2) * smoothstep(0.0, .5, z);
    col += mix(pearl, palette(s1.y + nebHue), .4) * s1.x * 1.25 * starGain;
    col += mix(pearl, palette(s2.y * 1.7 + .3), .3) * s2.x * .7 * starGain;

    // Aurora: three curtains of light rising from wavy hems, streaked by vertical rays.
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float a = -.5 + f * .75 + spin + .3 * sin(flow * .13 + f * 1.9);
      vec2 q = rot(-a) * p;
      float x = q.x;
      float hem = (-.62 + f * .42) * open
        + .24 * sin(x * 1.7 + flow * .21 + f * 2.1)
        + .1 * sin(x * 3.9 - flow * .33 + f * 1.3)
        + (noise(vec2(x * 1.3 + f * 5.0, flow * .08)) - .5) * .22
        + thinking * .12 * sin(d * 3.0 - flow * .4);
      float h = q.y - hem;
      float ray = noise(vec2(x * 7.5 + f * 13.0 + .8 * sin(flow * .11 + f), flow * .22 + f * 3.0));
      float fine = noise(vec2(x * 21.0 - f * 7.0, flow * .35));
      ray = .1 + .9 * pow(ray, 1.7) * (.6 + .4 * fine);
      float reach = (.2 + .55 * ray) * broad * (1.0 + energy * .35);
      float rise = smoothstep(-.16, .05, h) * exp(-max(h, 0.0) / reach);
      float b = rise * (.3 + 1.1 * ray);
      // The hue climbs the curtain and wanders along it, so one veil holds a whole gradient.
      float hue = f * .31 + x * .2 + h * .42 + flow * .019
        + .1 * sin(flow * .09 + f * 2.4) + speaking * .1 + story;
      vec3 tint = palette(hue);
      tint = mix(tint, mist, thinking * .3);
      tint = mix(tint, jade, listening * .3);
      col += tint * b * (1.0 + energy * .45);
      col += mix(tint, pearl, .55) * exp(-h * h * 45.0) * ray * .28;
    }

    // Voice moves through the light as soft swells of density, never as rings.
    col *= 1.0 + speaking * (.08 + energy * .45) * sin(d * 7.0 - flow * 2.6);
    col *= 1.0 + eventPulse * .6 * exp(-pow(d - (1.0 - eventPulse) * .9, 2.0) * 7.0);

    // Volume: light is fullest facing the viewer and sinks toward the limb,
    // then flares where the aurora reaches the glass wall, tying light and shell together.
    col *= mix(.4, 1.0, z);
    col += col * fres * 2.6;
    col *= inside;

    // Small white-hot core shining through the aurora.
    float coreGain = .8 + speaking * energy * .7 + thinking * .15 + listening * energy * .35
      + .08 * sin(breath * 2.0);
    col += pearl * exp(-r * r * 130.0) * coreGain * 1.7 * inside;
    // Living inner glow: the sphere's own hues swirl around the core and bleed into the glass.
    vec2 g = p0 * (1.0 + .3 * (1.0 - z));
    float gr = length(g);
    float ga = atan(g.y, g.x);
    float swirl = ga / 6.2832 + flow * .03 + .18 * sin(gr * 3.0 - flow * .35)
      + .1 * sin(ga * 2.0 + flow * .21) + mood * storytelling * .15;
    float glowGain = (.75 + coreGain * .45) * (1.0 + .12 * sin(breath * 2.0 + gr * 2.0));
    col += palette(swirl) * exp(-gr * gr * 5.5) * .55 * glowGain * inside;
    col += palette(swirl + .5 + gr * .35 - flow * .017) * exp(-gr * gr * 1.9) * .22 * glowGain * inside;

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
    vec3 keyLight = normalize(vec3(-.5, .62, .6));
    col += pearl * pow(max(dot(n, keyLight), 0.0), 110.0) * .32 * inside;
    col += pearl * pow(max(dot(n, keyLight), 0.0), 9.0) * .018 * inside;
    col += mist * pow(max(dot(n, normalize(vec3(.6, -.66, .3))), 0.0), 5.0) * fres * .8 * inside;
    col += rimTint * exp(-max(r - 1.0, 0.0) * 9.0) * (1.0 - inside) * rimW
      * (.07 + energy * .07 + listening * .04);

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
