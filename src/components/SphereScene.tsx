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
  uniform float time;
  uniform float energy;
  uniform float eventPulse;
  uniform float mode;
  uniform float sleeping;
  uniform float breath;
  uniform float storytelling;
  uniform float mood;
  uniform vec3 pearl;
  uniform vec3 jade;
  uniform vec3 gold;
  uniform vec3 mist;
  uniform vec3 sleepColor;

  float hash(vec3 p) { p = fract(p * .3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  float fbm(vec3 p) {
    float value = 0.0, amplitude = .5;
    for(int i=0;i<5;i++) { value += noise(p)*amplitude; p = p*2.08+vec3(3.1,1.4,2.7); amplitude *= .5; }
    return value;
  }
  void main() {
    vec2 p = (gl_FragCoord.xy - resolution * vec2(.5,.54)) / radius;
    float thinking = max(0.0,1.0-abs(mode-2.0));
    float listening = max(0.0,1.0-abs(mode-3.0));
    float speaking = max(0.0,1.0-abs(mode-1.0));
    float turn = time*(.035+thinking*.2)*(1.0-storytelling*.65);
    p = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p;
    float angle = atan(p.y,p.x);
    float breathe = 1.0 + mix(.025,.009,sleeping)*sin(breath) + energy*(.045+listening*.07);
    breathe += sin(angle*5.0+time*1.4)*energy*.022;
    p /= breathe;
    float d = length(p);
    float halo = exp(-max(d-1.0,0.0)*14.0)*(.045+energy*.035);
    vec3 color = mix(jade,mist,.3)*halo;
    float alpha = halo;
    if(d < 1.0) {
      float z = sqrt(max(0.0,1.0-dot(p,p)));
      vec3 n = vec3(p,z);
      float flow = time*(.08+thinking*.17+listening*.025)*(1.0-storytelling*.5);
      vec3 q = n*1.6 + vec3(flow*.35,-flow*.3,flow*.15);
      float warp = fbm(q+vec3(0,0,time*.04));
      float cloud = fbm(q*1.35+warp*1.1);
      float ribbon = pow(.5+.5*sin((angle*2.0+d*4.0+cloud*3.0)+flow),5.0);
      float light = pow(max(0.0,dot(n,normalize(vec3(-.65,.7,.8)))),2.8);
      float fresnel = pow(1.0-z,3.4);
      float rim = exp(-abs(d-(.978+.006*sin(angle*7.0+flow*3.0)))*125.0);
      float filaments = smoothstep(.42,.66,cloud)*(.55+.45*light);
      float petal = pow(.5+.5*sin(angle*3.0+d*3.5+warp*4.0-flow),3.0)*z;
      vec3 body = mix(jade,mist,smoothstep(.25,.75,cloud)+thinking*.16);
      body = mix(body,gold,clamp(ribbon*.65+speaking*energy*.2+storytelling*mood*.16,0.0,.8));
      color = body*(.1+.28*cloud+.17*light+energy*.18);
      color += mix(jade,mist,petal)*petal*(.34+listening*.12);
      color += gold*ribbon*.24*z;
      color += jade*rim*(.48+.22*energy+listening*.12);
      color += mist*fresnel*.15;
      float core = exp(-dot(p-vec2(-.03,.04),p-vec2(-.03,.04))*19.0);
      color += pearl*core*(.58+speaking*energy*.5+thinking*.1);
      float eventWave = exp(-pow(d - (1.0 - eventPulse * 1.8), 2.0) * 70.0);
      color += mix(jade,gold,.65)*eventWave*eventPulse*.28;
      alpha = 1.0;
    }
    if(d > 1.7) discard;
    color = mix(color, mix(color,sleepColor*.22,.3)*.4, sleeping);
    alpha *= mix(1.0,.65,sleeping);
    gl_FragColor = vec4(color,alpha);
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
      time: { value: 0 },
      energy: { value: 0 },
      eventPulse: { value: 0 },
      mode: { value: 0 },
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
      elapsed = 0,
      breath = 0;
    const modes: Record<SphereState, number> = {
      resting: 0,
      thinking: 2,
      speaking: 1,
      listening: 3,
      sleeping: 0,
    };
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
      if (!motion.matches) {
        elapsed += delta * (1 - uniforms.sleeping.value * 0.8);
        breath += delta * (0.65 + (Math.PI / 8 - 0.65) * uniforms.sleeping.value);
      }
      uniforms.time.value = elapsed;
      uniforms.breath.value = breath;
      uniforms.mode.value += (modes[active] - uniforms.mode.value) * 0.045;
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
