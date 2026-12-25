import { DoubleSide, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { palette } from '../palette.js';
import { petalGeometry } from './petals.js';

const COUNT = 80;

/** Petals thrown from the winning flowers. They land and drift on the water. */
export class PetalBurst {
  constructor(parent) {
    const material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.6 });
    this.meshes = {};
    for (const mark of ['X', 'O']) {
      const geometry = petalGeometry({
        length: 0.5, width: 0.17, cup: 0.7, curl: 0.2, rows: 4, cols: 2, colors: palette[mark],
      });
      const mesh = new InstancedMesh(geometry, material, COUNT);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.meshes[mark] = mesh;
      parent.add(mesh);
    }
    this.dummy = new Object3D();
    this.list = [];
  }

  throw(mark, sources) {
    if (this.mesh) this.mesh.visible = false;
    this.mesh = this.meshes[mark];
    this.mesh.visible = true;
    this.age = 0;
    this.list = Array.from({ length: COUNT }, (_, i) => {
      const from = sources[i % sources.length];
      const angle = Math.random() * Math.PI * 2;
      const push = 1.5 + Math.random() * 5.5;
      return {
        x: from.x, y: from.y, z: 0.4,
        vx: Math.cos(angle) * push, vy: Math.sin(angle) * push, vz: 4 + Math.random() * 4,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
        spin: (Math.random() - 0.5) * 9, size: 0.6 + Math.random() * 0.7,
      };
    });
  }

  update(dt) {
    if (!this.mesh?.visible) return;
    this.age += dt;
    const fade = Math.min(1, Math.max(0, (6.5 - this.age) / 1.2));
    if (fade === 0) this.mesh.visible = false;
    this.list.forEach((p, i) => {
      const landed = p.z <= 0.06 && p.vz < 0;
      const drag = Math.exp(-dt * (landed ? 2.6 : 0.9));
      p.vx = p.vx * drag + (landed ? 0.12 * dt : 0);
      p.vy *= drag;
      if (landed) {
        p.z = 0.05;
        p.rx *= Math.exp(-dt * 6);
        p.ry *= Math.exp(-dt * 6);
        p.rz += p.spin * 0.03 * dt;
      } else {
        p.vz -= 9 * dt;
        p.z += p.vz * dt;
        p.rx += p.spin * dt;
        p.ry += p.spin * 0.7 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx, p.ry, p.rz);
      this.dummy.scale.setScalar(p.size * fade + 0.0001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
