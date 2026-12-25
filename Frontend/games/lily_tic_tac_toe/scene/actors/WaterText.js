import { CanvasTexture, LinearFilter, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { planeVertex, waterSlope } from '../shaders/common.js';
import { palette } from '../palette.js';

const PX = 300;
const PAD = 90;

/** Lettering that floats on the water and bends when someone walks through. */
export class WaterText {
  constructor(shared, { font = 'Modak', color = palette.ivory } = {}) {
    this.font = font;
    this.canvas = document.createElement('canvas');
    this.shown = 0;
    this.goal = 0;
    this.pop = 0;
    this.text = null;
    this.material = new ShaderMaterial({
      vertexShader: planeVertex,
      uniforms: {
        ...shared,
        uText: { value: null },
        uColor: { value: color.clone() },
        uInk: { value: palette.ink },
        uShown: { value: 0 },
        uScale: { value: 1 },
        uPlane: { value: [1, 1] },
      },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec2 vWorld;
        uniform sampler2D uText;
        uniform vec3 uColor, uInk;
        uniform float uShown;
        uniform vec2 uPlane;
        ${waterSlope}
        void main() {
          vec2 slope = waterSlope(vWorld);
          float unrest = (1.0 - uShown);
          vec2 wave = vec2(sin(vWorld.y * 6.0 + uTime * 5.0), cos(vWorld.x * 5.0 - uTime * 4.0)) * unrest * 0.22;
          vec2 uv = vUv + (slope * 0.42 + wave) / uPlane;
          float body = texture2D(uText, uv).a;
          float shade = texture2D(uText, uv + vec2(-0.07, 0.085) / uPlane, 2.5).a;
          float inner = texture2D(uText, uv + vec2(0.03, -0.045) / uPlane, 1.5).a;
          vec3 col = mix(uColor * 0.80, uColor, inner);
          col += clamp(dot(slope, vec2(-0.5, 0.7)), -0.25, 0.25) * 0.9;
          float show = smoothstep(0.0, 0.8, uShown);
          float alpha = max(body, shade * 0.55) * show;
          gl_FragColor = vec4(mix(uInk, col, body), alpha);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new Mesh(new PlaneGeometry(1, 1), this.material);
    this.mesh.renderOrder = 1;
    this.mesh.position.z = 0.01;
    this.mesh.visible = false;
  }

  set(text) {
    if (text === this.text) return;
    const first = this.text === null;
    this.text = text;
    const g = this.canvas.getContext('2d');
    const font = `${PX}px "${this.font}"`;
    g.font = font;
    const m = g.measureText(text);
    // Size by the real glyphs, so every label is optically centred
    const left = m.actualBoundingBoxLeft;
    const inkW = left + m.actualBoundingBoxRight;
    const up = m.actualBoundingBoxAscent;
    const inkH = up + m.actualBoundingBoxDescent;
    this.canvas.width = Math.ceil(inkW + PAD * 2);
    this.canvas.height = Math.ceil(inkH + PAD * 2);
    g.font = font;
    g.fillStyle = '#fff';
    g.fillText(text, PAD + left, PAD + up);
    this.texture?.dispose();
    this.texture = new CanvasTexture(this.canvas);
    this.texture.magFilter = LinearFilter;
    this.texture.anisotropy = 4;
    this.material.uniforms.uText.value = this.texture;
    this.ink = { w: inkW, h: inkH };
    if (!first) this.pop = 1;
    this.fit();
  }

  /** @param box { x, y, h, maxWidth }: h is the height of the lettering */
  place(box) {
    this.box = box;
    this.mesh.position.x = box.x;
    this.mesh.position.y = box.y;
    this.fit();
  }

  fit() {
    if (!this.box || !this.ink) return;
    let k = this.box.h / this.ink.h;
    if (this.box.maxWidth) k = Math.min(k, this.box.maxWidth / this.ink.w);
    this.size = [this.canvas.width * k, this.canvas.height * k];
    this.material.uniforms.uPlane.value = this.size;
  }

  show(on) {
    this.goal = on ? 1 : 0;
  }

  update(dt) {
    this.shown += (this.goal - this.shown) * (1 - Math.exp(-dt * (this.goal ? 3.6 : 8)));
    this.pop *= Math.exp(-dt * 5);
    this.mesh.visible = this.shown > 0.01 && !!this.size;
    if (!this.mesh.visible) return;
    const s = 1 + this.pop * 0.35;
    this.mesh.scale.set(this.size[0] * s, this.size[1] * s, 1);
    this.material.uniforms.uShown.value = this.shown;
  }

  dispose() {
    this.texture?.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
