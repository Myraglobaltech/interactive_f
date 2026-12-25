import {
  Color, DoubleSide, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion,
  SphereGeometry, Vector3,
} from 'three';
import { palette } from '../palette.js';
import { petalGeometry } from './petals.js';

const Z = new Vector3(0, 0, 1);
const X = new Vector3(1, 0, 0);
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const jitter = (i, k = 1) => {
  const s = Math.sin(i * 127.1 * k + 11.7) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};

let shared;
function parts() {
  if (shared) return shared;
  const material = (extra) =>
    new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.62, ...extra });
  shared = {
    lotusPetal: petalGeometry({ length: 1, width: 0.25, cup: 0.6, curl: 0.12, tip: 1.2, colors: palette.X }),
    lotusMaterial: material({ emissive: new Color('#ff2a6d'), emissiveIntensity: 0.2 }),
    seed: new SphereGeometry(1, 10, 8),
    seedMaterial: new MeshStandardMaterial({ color: '#ffc928', roughness: 0.5, emissive: '#ff9000', emissiveIntensity: 0.25 }),
    marigoldPetal: petalGeometry({
      length: 1, width: 0.52, cup: 0.35, curl: 0.25, tip: 0.72, notch: 0.22, rows: 4, cols: 4, colors: palette.O,
    }),
    marigoldMaterial: material({ emissive: new Color('#ff8c00'), emissiveIntensity: 0.36 }),
  };
  return shared;
}

/** Pink water lily. Every petal lies on a diagonal, so from above it is an X. */
function lilyPetals() {
  const list = [];
  const layers = [
    { size: 1.06, tilt: 0.06, delay: 0, spread: 0 },
    { size: 0.76, tilt: 0.3, delay: 0.1, spread: 0 },
    { size: 0.48, tilt: 0.6, delay: 0.2, spread: 0 },
  ];
  layers.forEach((layer, l) => {
    for (let k = 0; k < 4; k++) {
      const i = l * 4 + k;
      list.push({
        angle: Math.PI / 4 + (k * Math.PI) / 2 + jitter(i) * 0.07,
        size: layer.size * (1 + jitter(i, 2) * 0.06),
        openTilt: layer.tilt + jitter(i, 3) * 0.06,
        delay: layer.delay + k * 0.03,
        base: 0.1 - l * 0.025,
        lift: 0.05 + l * 0.05,
      });
    }
  });
  return list;
}

/** Marigold garland: ruffled petals wrapped around a ring, so it is an O. */
function garlandPetals() {
  const list = [];
  const R = 0.64;
  const rows = [
    { around: -0.05, count: 26, size: 0.36 },
    { around: 0.5, count: 25, size: 0.34 },
    { around: 1.05, count: 23, size: 0.31 },
    { around: 1.6, count: 21, size: 0.28 },
    { around: 2.2, count: 18, size: 0.29 },
    { around: 2.85, count: 16, size: 0.3 },
  ];
  rows.forEach((row, r) => {
    for (let k = 0; k < row.count; k++) {
      const i = r * 40 + k;
      const angle = ((k + (r % 2) * 0.5 + jitter(i) * 0.35) / row.count) * Math.PI * 2;
      list.push({ R, angle, around: row.around + jitter(i, 2) * 0.55, size: row.size * (1 + jitter(i, 3) * 0.4) });
    }
  });
  return list;
}

const LILY = lilyPetals();
const GARLAND = garlandPetals();
const m = new Matrix4();
const q = new Quaternion();
const q2 = new Quaternion();
const p = new Vector3();
const s = new Vector3();

/**
 * A player's mark. `goal` 0 is closed and hidden, 1 is full bloom; the
 * values between show the bud that grows while someone stands on the pad.
 */
export class Flower {
  constructor(mark) {
    const kit = parts();
    this.mark = mark;
    this.open = 0;
    this.speed = 0;
    this.goal = 0;
    this.drawn = -1;
    this.group = new Group();
    if (mark === 'X') {
      this.petals = new InstancedMesh(kit.lotusPetal, kit.lotusMaterial, LILY.length);
      this.seeds = new InstancedMesh(kit.seed, kit.seedMaterial, 19);
      this.seeds.castShadow = true;
      this.group.add(this.seeds);
    } else {
      this.petals = new InstancedMesh(kit.marigoldPetal, kit.marigoldMaterial, GARLAND.length);
      const tone = new Color();
      GARLAND.forEach((_, i) => {
        const v = 0.86 + (jitter(i, 5) + 0.5) * 0.2;
        this.petals.setColorAt(i, tone.setRGB(v, v * (0.92 + jitter(i, 6) * 0.14), v));
      });
    }
    this.petals.castShadow = true;
    this.petals.receiveShadow = true;
    this.petals.frustumCulled = false;
    this.group.add(this.petals);
    this.group.visible = false;
  }

  update(dt) {
    // Spring with a little overshoot, so a bloom lands with a bounce
    const stiffness = this.goal >= 1 ? 90 : 60;
    const damping = this.goal >= 1 ? 11 : 15;
    const steps = Math.ceil(dt / 0.017);
    for (let i = 0; i < steps; i++) {
      this.speed += ((this.goal - this.open) * stiffness - this.speed * damping) * (dt / steps);
      this.open += this.speed * (dt / steps);
    }
    this.group.visible = this.open > 0.015;
    if (!this.group.visible || Math.abs(this.open - this.drawn) < 0.0015) return;
    this.drawn = this.open;
    if (this.mark === 'X') this.poseLily(this.open);
    else this.poseGarland(this.open);
    this.petals.instanceMatrix.needsUpdate = true;
  }

  poseLily(open) {
    LILY.forEach((d, i) => {
      const t = Math.max(0, open - d.delay * (1 - Math.min(1, open)));
      const grow = 0.34 + 0.66 * smooth(0, 1, t) + Math.max(0, t - 1) * 0.6;
      const tilt = 1.42 + (d.openTilt - 1.42) * Math.min(1.08, Math.pow(t, 1.3));
      const size = d.size * grow * smooth(0, 0.16, open);
      q.setFromAxisAngle(Z, d.angle - Math.PI / 2).multiply(q2.setFromAxisAngle(X, tilt));
      p.set(Math.cos(d.angle) * d.base * grow, Math.sin(d.angle) * d.base * grow, d.lift);
      this.petals.setMatrixAt(i, m.compose(p, q, s.setScalar(size)));
    });
    const bloom = smooth(0.4, 1, open);
    for (let i = 0; i < 19; i++) {
      const ring = i === 0 ? 0 : i < 7 ? 1 : 2;
      const angle = ring === 1 ? (i * Math.PI) / 3 : (i * Math.PI) / 6;
      const r = ring * 0.062 * bloom;
      p.set(Math.cos(angle) * r, Math.sin(angle) * r, 0.2 + (ring === 2 ? 0.07 : 0));
      this.seeds.setMatrixAt(i, m.compose(p, q.identity(), s.setScalar(0.038 * bloom + 0.0001)));
    }
    this.seeds.instanceMatrix.needsUpdate = true;
  }

  poseGarland(open) {
    GARLAND.forEach((d, i) => {
      // Buds first, then the bloom runs round the ring
      const turn = (((d.angle / (Math.PI * 2)) % 1) + 1) % 1;
      const bud = smooth(0, 0.2, open) * 0.36;
      const full = smooth(0.35 + turn * 0.3, 0.7 + turn * 0.3, open) * 0.64;
      const size = d.size * (bud + full + Math.max(0, open - 1) * 0.5);
      const out = d.angle;
      q.setFromAxisAngle(Z, out - Math.PI / 2).multiply(q2.setFromAxisAngle(X, d.around));
      p.set(Math.cos(out) * d.R, Math.sin(out) * d.R, 0.09);
      this.petals.setMatrixAt(i, m.compose(p, q, s.set(size, size, size)));
    });
  }
}
