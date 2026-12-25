import {
  BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial,
  PlaneGeometry, ShaderMaterial, SRGBColorSpace,
} from 'three';
import { palette } from '../palette.js';
import { planeVertex } from '../shaders/common.js';
import { Flower } from './Flower.js';

const NOTCH = 0.17;

function seeded(seed) {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

function padGeometry() {
  const rings = 14;
  const spokes = 84;
  const pos = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= rings; i++) {
    const r = i / rings;
    for (let j = 0; j <= spokes; j++) {
      const t = j / spokes;
      // The slit narrows toward the centre and has rounded lips
      const lip = Math.pow(Math.sin(Math.PI * t), 0.16);
      const gap = NOTCH * (0.35 + 0.65 * r);
      const a = gap + t * (Math.PI * 2 - gap * 2);
      const wave = Math.sin(a * 5) * 0.012 + Math.sin(a * 9 + 1) * 0.007;
      const reach = r * (0.985 + wave) * (0.9 + 0.1 * lip);
      const rim = Math.max(0, (r - 0.84) / 0.16);
      const z = 0.035 + rim * rim * (0.085 + wave * 2.2) - (1 - r) * 0.02;
      pos.push(Math.cos(a) * reach, Math.sin(a) * reach, z);
      uv.push(0.5 + Math.cos(a) * r * 0.5, 0.5 + Math.sin(a) * r * 0.5);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < spokes; j++) {
      const a = i * (spokes + 1) + j;
      const b = a + spokes + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Paints leaf colour and a matching height map: veins, mottling, rim. */
function paintLeaf(seed) {
  const size = 640;
  const rnd = seeded(seed);
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')];
  };
  const [color, g] = make();
  const [height, h] = make();
  const mid = size / 2;

  const base = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
  base.addColorStop(0, '#c4dc57');
  base.addColorStop(0.22, '#86bd3e');
  base.addColorStop(0.62, '#4d9a37');
  base.addColorStop(0.9, '#3b8736');
  base.addColorStop(0.965, '#8bb544');
  base.addColorStop(1, '#a8553f');
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, size, size);

  for (let i = 0; i < 260; i++) {
    const a = rnd() * 7;
    const r = Math.sqrt(rnd()) * mid * 0.95;
    const x = mid + Math.cos(a) * r;
    const y = mid + Math.sin(a) * r;
    const w = 8 + rnd() * 34;
    const blot = g.createRadialGradient(x, y, 0, x, y, w);
    const tone = rnd() > 0.5 ? '205,232,110' : '20,84,44';
    blot.addColorStop(0, `rgba(${tone},${0.05 + rnd() * 0.12})`);
    blot.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = blot;
    g.fillRect(x - w, y - w, w * 2, w * 2);
  }

  const vein = (x, y, a, len, w, depth) => {
    const bend = (rnd() - 0.5) * 0.25;
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    const cx = x + Math.cos(a + bend) * len * 0.55;
    const cy = y + Math.sin(a + bend) * len * 0.55;
    const stroke = (ctx, style, width, dx = 0, dy = 0) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy);
      ctx.quadraticCurveTo(cx + dx, cy + dy, x2 + dx, y2 + dy);
      ctx.stroke();
    };
    stroke(g, 'rgba(16,72,38,0.28)', w * 1.9, 2, 3);
    stroke(g, `rgba(214,236,132,${depth ? 0.5 : 0.78})`, w);
    stroke(h, 'rgba(255,255,255,0.35)', w * 2.4);
    stroke(h, 'rgba(255,255,255,0.8)', w);
    if (depth < 2) {
      vein(x2, y2, a + 0.3 + rnd() * 0.14, len * 0.62, w * 0.6, depth + 1);
      vein(x2, y2, a - 0.3 - rnd() * 0.14, len * 0.62, w * 0.6, depth + 1);
    }
  };
  const count = 13;
  for (let i = 0; i < count; i++) {
    const a = NOTCH * 1.6 + (i / (count - 1)) * (Math.PI * 2 - NOTCH * 3.2);
    vein(mid, mid, a, mid * (0.4 + rnd() * 0.05), 5.4, 0);
  }

  const map = new CanvasTexture(color);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const bumpMap = new CanvasTexture(height);
  return new MeshStandardMaterial({ map, bumpMap, bumpScale: 3, roughness: 0.42, metalness: 0 });
}

let kit;
const parts = () =>
  (kit ??= {
    geometry: padGeometry(),
    leaves: [11, 57, 203].map(paintLeaf),
    ring: new PlaneGeometry(2.7, 2.7),
  });

const ringFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uProgress, uGlow;
  void main() {
    vec2 p = (vUv - 0.5) * 2.7;
    float d = length(p);
    float aa = fwidth(d) * 1.2;
    float turn = fract(atan(p.x, p.y) / 6.28318 + 1.0);
    float arc = uProgress >= 1.0 ? 1.0 : 1.0 - smoothstep(uProgress - 0.004, uProgress + 0.004, turn);
    float line = smoothstep(1.03 - aa, 1.03 + aa, d) * (1.0 - smoothstep(1.125 - aa, 1.125 + aa, d));
    float track = line * step(0.001, uProgress) * 0.28;
    float halo = exp(-pow((d - 1.07) * 7.0, 2.0)) * 0.5;
    float a = max(line * arc, track) + halo * max(uGlow, arc * step(0.001, uProgress));
    a = max(a, line * uGlow);
    vec3 col = mix(uColor, vec3(1.0), line * 0.18);
    gl_FragColor = vec4(col, min(a, 1.0));
    #include <colorspace_fragment>
  }
`;

const ease = (now, goal, dt, rate) => now + (goal - now) * (1 - Math.exp(-dt * rate));
let made = 0;

/** A floating pad: a place to stand, with room for each player's flower. */
export class LilyPad {
  constructor(box, { flowerScale = 0.92 } = {}) {
    const { geometry, leaves, ring } = parts();
    const n = made++;
    this.phase = n * 1.7;
    this.box = { ...box };
    this.goal = { ...box };
    this.scale = 0;
    this.scaleSpeed = 0;
    this.shown = false;
    this.delay = 0;
    this.press = 0;
    this.pressed = 0;
    this.tilt = { x: 0, y: 0 };
    this.lean = { x: 0, y: 0 };
    this.progress = 0;
    this.glow = 0;
    this.glowGoal = 0;

    this.group = new Group();
    this.group.visible = false;
    this.leaf = new Mesh(geometry, leaves[n % leaves.length]);
    this.leaf.rotation.z = n * 2.399;
    this.leaf.receiveShadow = true;

    this.ringMaterial = new ShaderMaterial({
      vertexShader: planeVertex,
      fragmentShader: ringFragment,
      uniforms: {
        uColor: { value: palette.neutral.clone() },
        uProgress: { value: 0 },
        uGlow: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
    });
    this.ring = new Mesh(ring, this.ringMaterial);
    this.ring.position.z = 0.015;
    this.ring.renderOrder = 2;

    this.flowerScale = flowerScale;
    this.flowers = {};
    this.group.add(this.leaf, this.ring);
  }

  /** Flowers are made on first use and then kept. */
  flower(mark) {
    if (!this.flowers[mark]) {
      const flower = new Flower(mark);
      flower.group.position.z = 0.05;
      flower.group.scale.setScalar(this.flowerScale);
      this.flowers[mark] = flower;
      this.group.add(flower.group);
    }
    return this.flowers[mark];
  }

  setBloom(mark, goal) {
    if (goal > 0 || this.flowers[mark]) this.flower(mark).goal = goal;
  }

  show(on, delay = 0) {
    if (on === this.shown) return;
    this.shown = on;
    this.delay = delay;
  }

  setColor(color) {
    this.ringMaterial.uniforms.uColor.value.copy(color);
  }

  update(dt, time) {
    if (this.delay > 0) this.delay -= dt;
    else {
      const goal = this.shown ? 1 : 0;
      const steps = Math.ceil(dt / 0.017);
      for (let i = 0; i < steps; i++) {
        this.scaleSpeed += ((goal - this.scale) * 70 - this.scaleSpeed * 11.5) * (dt / steps);
        this.scale = Math.max(0, this.scale + this.scaleSpeed * (dt / steps));
      }
    }
    for (const key of ['x', 'y', 'r']) this.box[key] = ease(this.box[key], this.goal[key], dt, 4.5);
    this.pressed = ease(this.pressed, this.press, dt, 9);
    this.lean.x = ease(this.lean.x, this.tilt.x, dt, 7);
    this.lean.y = ease(this.lean.y, this.tilt.y, dt, 7);
    this.glow = ease(this.glow, this.glowGoal, dt, 6);

    this.group.visible = this.scale > 0.02;
    if (!this.group.visible) return;

    const bob = Math.sin(time * 0.9 + this.phase);
    this.group.position.set(
      this.box.x + Math.sin(time * 0.5 + this.phase) * 0.025,
      this.box.y + Math.cos(time * 0.43 + this.phase * 2) * 0.025,
      0.05 + bob * 0.02,
    );
    this.group.scale.setScalar(this.box.r * this.scale * (1 - this.pressed * 0.045));
    this.group.rotation.set(
      bob * 0.025 - this.lean.y * 0.16,
      Math.cos(time * 0.8 + this.phase) * 0.025 + this.lean.x * 0.16,
      Math.sin(time * 0.3 + this.phase) * 0.03,
    );
    this.ringMaterial.uniforms.uProgress.value = this.progress;
    this.ringMaterial.uniforms.uGlow.value = this.glow;
    this.ring.visible = this.progress > 0.001 || this.glow > 0.01;
    for (const mark in this.flowers) this.flowers[mark].update(dt);
  }
}
