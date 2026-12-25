import {
  CanvasTexture, CapsuleGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace,
} from 'three';

function wingTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');
  const outline = () => {
    g.beginPath();
    g.moveTo(4, 74);
    g.bezierCurveTo(120, 34, 330, 6, 460, 26);
    g.bezierCurveTo(520, 40, 515, 100, 450, 124);
    g.bezierCurveTo(330, 160, 130, 140, 4, 86);
    g.closePath();
  };
  outline();
  const fill = g.createLinearGradient(0, 0, 512, 160);
  fill.addColorStop(0, 'rgba(190,255,250,0.85)');
  fill.addColorStop(0.45, 'rgba(225,250,255,0.62)');
  fill.addColorStop(0.8, 'rgba(255,225,245,0.66)');
  fill.addColorStop(1, 'rgba(200,240,255,0.8)');
  g.fillStyle = fill;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(20,70,110,0.5)';
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    g.moveTo(0, 80);
    g.quadraticCurveTo(200, 10 + i * 22, 512, 6 + i * 25);
    g.stroke();
  }
  for (let x = 60; x < 512; x += 24) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 18, 160);
    g.stroke();
  }
  g.restore();
  outline();
  g.strokeStyle = 'rgba(16,62,104,0.85)';
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = 'rgba(12,52,96,0.9)';
  g.fillRect(420, 22, 44, 14);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * The computer player. It hovers over pads while it "thinks", the same way
 * the children do, then settles on one.
 */
export class Dragonfly {
  constructor() {
    this.group = new Group();
    this.group.visible = false;
    this.body = new Group();
    this.group.add(this.body);

    const shell = (color, extra) =>
      new MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.15, ...extra });
    const blue = shell('#1377e0', { emissive: '#0a3fa0', emissiveIntensity: 0.35 });
    const navy = shell('#0b2f63');
    const eye = shell('#d8412f', { roughness: 0.12 });
    const ball = new SphereGeometry(1, 20, 14);

    const add = (geometry, material, x, y, z, sx, sy, sz) => {
      const mesh = new Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = true;
      this.body.add(mesh);
      return mesh;
    };
    add(ball, blue, 0, 0.14, 0, 0.13, 0.2, 0.13);
    add(ball, navy, 0, 0.27, 0.05, 0.09, 0.07, 0.07);
    add(ball, navy, 0, 0.4, 0, 0.1, 0.08, 0.08);
    add(ball, eye, -0.085, 0.42, 0.03, 0.085, 0.09, 0.085);
    add(ball, eye, 0.085, 0.42, 0.03, 0.085, 0.09, 0.085);
    this.tail = [];
    const segment = new CapsuleGeometry(1, 1.4, 4, 12);
    for (let i = 0; i < 8; i++) {
      const w = 0.066 - i * 0.0035;
      this.tail.push(add(segment, i % 2 ? navy : blue, 0, -0.1 - i * 0.115, 0, w, 0.05, w));
    }

    const wing = new PlaneGeometry(1.02, 0.32);
    wing.translate(0.51, 0, 0);
    const wingMaterial = new MeshBasicMaterial({
      map: wingTexture(), transparent: true, side: DoubleSide, depthWrite: false,
    });
    this.wings = [
      { side: 1, y: 0.2, sweep: 0.2 },
      { side: 1, y: 0.04, sweep: -0.24 },
      { side: -1, y: 0.2, sweep: 0.2 },
      { side: -1, y: 0.04, sweep: -0.24 },
    ].map(({ side, y, sweep }) => {
      const root = new Group();
      root.position.set(side * 0.06, y, 0.1);
      root.rotation.z = side > 0 ? sweep : Math.PI - sweep;
      const mesh = new Mesh(wing, wingMaterial);
      mesh.renderOrder = 5;
      root.add(mesh);
      this.body.add(root);
      return mesh;
    });

    this.at = { x: 0, y: 8 };
    this.goal = { x: 0, y: 8 };
    this.speed = { x: 0, y: 0 };
    this.heading = 0;
    this.size = 1;
    this.resting = false;
  }

  /** @param facing heading to hold once it arrives, in radians */
  flyTo(x, y, { size = 1, resting = false, facing = 0.25 } = {}) {
    Object.assign(this.goal, { x, y });
    this.goalSize = size;
    this.resting = resting;
    this.facing = facing;
  }

  update(dt, time) {
    const steps = Math.ceil(dt / 0.017);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      for (const k of ['x', 'y']) {
        this.speed[k] += ((this.goal[k] - this.at[k]) * 32 - this.speed[k] * 9.5) * h;
        this.at[k] += this.speed[k] * h;
      }
    }
    this.size += ((this.goalSize ?? 1) - this.size) * (1 - Math.exp(-dt * 5));
    const pace = Math.hypot(this.speed.x, this.speed.y);
    const want = pace > 1.2 ? Math.atan2(-this.speed.x, this.speed.y) : this.facing ?? 0;
    const turn = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += turn * (1 - Math.exp(-dt * 9));

    const hover = this.resting && pace < 0.6 ? 0.25 : 1;
    this.group.visible = Math.abs(this.at.y) < 7;
    this.group.position.set(
      this.at.x + Math.sin(time * 2.3) * 0.05 * hover,
      this.at.y + Math.cos(time * 1.9) * 0.05 * hover,
      1.0 + Math.sin(time * 3.1) * 0.05,
    );
    this.group.scale.setScalar(this.size * 1.25);
    this.group.rotation.z = this.heading;
    this.tail.forEach((part, i) => {
      part.position.x = Math.sin(time * 2.6 - i * 0.35) * 0.0045 * i * i * 0.5;
    });
    const beat = hover < 1 ? Math.sin(time * 5) * 0.16 : Math.sin(time * 58) * 0.75;
    this.wings.forEach((w, i) => (w.rotation.x = beat * (i % 2 ? -1 : 1)));
  }
}
