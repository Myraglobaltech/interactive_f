import {
  HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry,
  RGBAFormat, Scene, ShaderMaterial, Vector2, Vector4, WebGLRenderTarget,
} from 'three';
import { fullscreenVertex } from './shaders/common.js';
import { FLOOR_HEIGHT } from './layout.js';

const ROWS = 200;
const MAX_DROPS = 12;

/** Small GPU wave simulation. Footsteps push the surface, waves do the rest. */
export class RippleSim {
  constructor(renderer, aspect) {
    this.renderer = renderer;
    this.drops = [];
    this.clock = 0;
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.material = new ShaderMaterial({
      vertexShader: fullscreenVertex,
      uniforms: {
        uPrev: { value: null },
        uTexel: { value: new Vector2() },
        uSize: { value: new Vector2() },
        uDrops: { value: Array.from({ length: MAX_DROPS }, () => new Vector4()) },
      },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uPrev;
        uniform vec2 uTexel, uSize;
        uniform vec4 uDrops[${MAX_DROPS}];
        void main() {
          vec2 now = texture2D(uPrev, vUv).rg;
          float sum =
            texture2D(uPrev, vUv + vec2(uTexel.x, 0.0)).r + texture2D(uPrev, vUv - vec2(uTexel.x, 0.0)).r +
            texture2D(uPrev, vUv + vec2(0.0, uTexel.y)).r + texture2D(uPrev, vUv - vec2(0.0, uTexel.y)).r;
          float h = (sum * 0.5 - now.g);
          h = mix(h, now.r, 0.12) * 0.984;
          vec2 world = (vUv - 0.5) * uSize;
          for (int i = 0; i < ${MAX_DROPS}; i++) {
            float d = length(world - uDrops[i].xy) / max(uDrops[i].z, 0.001);
            h -= uDrops[i].w * exp(-d * d * 3.0);
          }
          gl_FragColor = vec4(clamp(h, -1.0, 1.0), now.r, 0.0, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });
    this.scene = new Scene();
    this.scene.add(new Mesh(new PlaneGeometry(2, 2), this.material));
    this.resize(aspect);
  }

  resize(aspect) {
    this.targets?.forEach((t) => t.dispose());
    const cols = Math.round(ROWS * aspect);
    this.targets = [0, 1].map(
      () =>
        new WebGLRenderTarget(cols, ROWS, {
          type: HalfFloatType,
          format: RGBAFormat,
          minFilter: LinearFilter,
          magFilter: LinearFilter,
          depthBuffer: false,
        }),
    );
    this.material.uniforms.uTexel.value.set(1 / cols, 1 / ROWS);
    this.material.uniforms.uSize.value.set(FLOOR_HEIGHT * aspect, FLOOR_HEIGHT);
    for (const target of this.targets) {
      this.renderer.setRenderTarget(target);
      this.renderer.clear();
    }
    this.renderer.setRenderTarget(null);
  }

  get texture() {
    return this.targets[0].texture;
  }

  get texel() {
    return this.material.uniforms.uTexel.value;
  }

  drop(x, y, radius, strength) {
    if (this.drops.length < 64) this.drops.push([x, y, radius, strength]);
  }

  update(dt) {
    this.clock = Math.min(this.clock + dt, 4 / 60);
    while (this.clock >= 1 / 60) {
      this.clock -= 1 / 60;
      const batch = this.drops.splice(0, MAX_DROPS);
      this.material.uniforms.uDrops.value.forEach((v, i) => v.set(...(batch[i] ?? [0, 0, 1, 0])));
      this.material.uniforms.uPrev.value = this.targets[0].texture;
      this.renderer.setRenderTarget(this.targets[1]);
      this.renderer.render(this.scene, this.camera);
      this.targets.reverse();
    }
    this.renderer.setRenderTarget(null);
  }

  dispose() {
    this.targets.forEach((t) => t.dispose());
    this.material.dispose();
  }
}
