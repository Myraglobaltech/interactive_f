import {
  CanvasTexture, Group, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace,
} from 'three';

const COATS = [
  { body: '#fff4e6', patch: '#ff5a1f' },
  { body: '#ffb02e', patch: '#ffd98a' },
  { body: '#fff1e0', patch: '#e8361d' },
  { body: '#ff7a2b', patch: '#fff0dc' },
];

function paint({ body, patch }, seed) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 224;
  const g = c.getContext('2d');
  const y = 112;
  g.fillStyle = body;
  // Fins first, slightly see-through. The head points right.
  g.globalAlpha = 0.6;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(370, y + s * 34);
    g.quadraticCurveTo(350, y + s * 104, 282, y + s * 100);
    g.quadraticCurveTo(300, y + s * 60, 326, y + s * 36);
    g.fill();
    g.beginPath();
    g.moveTo(224, y + s * 26);
    g.quadraticCurveTo(200, y + s * 66, 158, y + s * 62);
    g.quadraticCurveTo(180, y + s * 36, 194, y + s * 22);
    g.fill();
    g.beginPath();
    g.moveTo(100, y);
    g.quadraticCurveTo(50, y + s * 14, 6, y + s * 62);
    g.quadraticCurveTo(24, y + s * 14, 60, y);
    g.fill();
  }
  g.globalAlpha = 1;
  const shape = () => {
    g.beginPath();
    g.moveTo(492, y);
    g.bezierCurveTo(478, y - 40, 420, y - 52, 340, y - 48);
    g.bezierCurveTo(230, y - 40, 150, y - 14, 74, y - 5);
    g.lineTo(74, y + 5);
    g.bezierCurveTo(150, y + 14, 230, y + 40, 340, y + 48);
    g.bezierCurveTo(420, y + 52, 478, y + 40, 492, y);
    g.closePath();
  };
  shape();
  g.fill();
  g.save();
  shape();
  g.clip();
  g.fillStyle = patch;
  for (let i = 0; i < 5; i++) {
    const s = Math.sin(seed * 9.1 + i * 4.7);
    g.beginPath();
    g.ellipse(430 - i * 74, y + s * 22, 34 + 12 * Math.cos(seed + i * 2), 24 + 8 * s, s, 0, 7);
    g.fill();
  }
  const round = g.createLinearGradient(0, y - 52, 0, y + 52);
  round.addColorStop(0, 'rgba(40,30,30,0.45)');
  round.addColorStop(0.35, 'rgba(255,255,255,0.12)');
  round.addColorStop(1, 'rgba(20,20,40,0.5)');
  g.fillStyle = round;
  g.fillRect(0, 0, 512, 224);
  g.restore();
  g.fillStyle = '#1a1512';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(456, y + s * 27, 6, 0, 7);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  uniform float uSwim;
  void main() {
    vUv = uv;
    vec3 p = position;
    float back = 0.5 - p.x;
    p.y += sin(back * 5.0 - uSwim) * 0.10 * back * back + sin(-uSwim) * 0.01;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform float uShadow;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    if (uShadow > 0.5) c = vec4(0.0, 0.03, 0.03, c.a * 0.42);
    gl_FragColor = vec4(c.rgb * 0.95, c.a);
  }
`;

/** Fish that wander under the pads and dart away from footsteps. */
export class KoiShoal {
  constructor(parent, count = 5) {
    const plane = new PlaneGeometry(1, 0.4375, 26, 1);
    this.fish = Array.from({ length: count }, (_, i) => {
      const map = paint(COATS[i % COATS.length], i + 1);
      const swim = { value: i };
      const make = (shadow) =>
        new Mesh(
          plane,
          new ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: { uMap: { value: map }, uSwim: swim, uShadow: { value: shadow } },
            transparent: true,
            depthTest: false,
            depthWrite: false,
          }),
        );
      const group = new Group();
      const shade = make(1);
      const body = make(0);
      shade.renderOrder = 1;
      body.renderOrder = 2;
      group.add(body);
      group.scale.setScalar(1.55 + (i % 3) * 0.3);
      shade.scale.copy(group.scale);
      parent.add(shade, group);
      return {
        group, shade, swim,
        x: (i - 2) * 2.6, y: Math.sin(i * 2.2) * 3.4, heading: i * 1.9, pace: 0.6, turn: 0, fear: 0,
      };
    });
  }

  update(dt, time, points, W, H) {
    this.fish.forEach((f, i) => {
      let steer = Math.sin(time * 0.31 + i * 2.1) * 0.5 + Math.sin(time * 0.17 + i * 5.3) * 0.4;
      const toward = (angle) => Math.atan2(Math.sin(angle - f.heading), Math.cos(angle - f.heading));
      if (Math.abs(f.x) > W / 2 - 0.6 || Math.abs(f.y) > H / 2 - 0.6) {
        steer = toward(Math.atan2(-f.y, -f.x)) * 1.6;
      }
      for (const p of points) {
        const d = Math.hypot(f.x - p.x, f.y - p.y);
        if (d < 1.5) {
          f.fear = 1;
          steer = toward(Math.atan2(f.y - p.y, f.x - p.x)) * 5;
        }
      }
      f.fear *= Math.exp(-dt * 0.9);
      f.turn += (steer - f.turn) * (1 - Math.exp(-dt * 5));
      f.heading += f.turn * dt;
      f.pace += (0.5 + f.fear * 3.2 - f.pace) * (1 - Math.exp(-dt * 5));
      f.x += Math.cos(f.heading) * f.pace * dt;
      f.y += Math.sin(f.heading) * f.pace * dt;
      f.swim.value += dt * (3 + f.pace * 4.5);
      f.group.position.set(f.x, f.y, -0.6);
      f.shade.position.set(f.x + 0.2, f.y - 0.26, -0.9);
      f.group.rotation.z = f.shade.rotation.z = f.heading;
    });
  }
}
