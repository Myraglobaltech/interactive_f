import {
  Group, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, Vector4, WebGLRenderTarget,
} from 'three';
import { fullscreenVertex, noise, planeVertex, waterSlope } from './shaders/common.js';
import { palette } from './palette.js';

export const MAX_SHADOWS = 14;

/** Pebbles are worked out once and kept as a texture. */
function bakePebbles(renderer, aspect) {
  const target = new WebGLRenderTarget(Math.round(900 * aspect), 900, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const material = new ShaderMaterial({
    vertexShader: fullscreenVertex,
    uniforms: { uAspect: { value: aspect } },
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uAspect;
      ${noise}
      // xy: id of the nearest stone, z: height of the stone surface
      vec3 stones(vec2 p) {
        p += 0.18 * vec2(vnoise(p * 1.7), vnoise(p * 1.7 + 9.0));
        vec2 i = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        vec2 id = i;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y);
          vec2 o = hash2(i + g) * 0.8 + 0.1;
          float d = length(g + o - f);
          if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d;
        }
        // Rounded by distance from the centre, so stones are smooth, not faceted
        float round_ = sqrt(max(0.0, 1.0 - pow(d1 / 0.6, 2.0)));
        return vec3(id, round_ * smoothstep(0.0, 0.3, d2 - d1));
      }
      vec3 stoneColor(vec2 id) {
        vec2 h = hash2(id + 3.3);
        vec3 c = mix(vec3(0.09, 0.17, 0.14), vec3(0.34, 0.32, 0.19), h.x);
        c = mix(c, vec3(0.15, 0.27, 0.27), step(0.7, h.y));
        c = mix(c, vec3(0.60, 0.50, 0.34), step(0.93, h.y));
        return c * (0.7 + 0.5 * h.x);
      }
      void main() {
        vec2 p = vec2(vUv.x * uAspect, vUv.y) * 10.0;
        float blend = smoothstep(0.42, 0.6, fbm(p * 0.45 + 2.0));
        vec3 col = vec3(0.0);
        for (int k = 0; k < 2; k++) {
          float s = k == 0 ? 1.7 : 3.4;
          vec3 a = stones(p * s);
          float e = 0.02;
          float hx = stones((p + vec2(e, 0.0)) * s).z - a.z;
          float hy = stones((p + vec2(0.0, e)) * s).z - a.z;
          vec3 n = normalize(vec3(-hx, -hy, e * s * 1.5));
          float light = max(dot(n, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
          vec3 c = stoneColor(a.xy + float(k) * 50.0);
          c *= 0.85 + 0.3 * vnoise(p * s * 6.0);
          c *= (0.25 + 1.05 * light) * mix(0.42, 1.0, a.z);
          float w = k == 0 ? 1.0 - blend : blend;
          col += c * w;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthTest: false,
  });
  const scene = new Scene();
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  scene.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(scene, new OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

/**
 * Two passes: the pond bed and fish are drawn first, then the surface bends
 * that picture by the slope of the waves.
 */
export class Water {
  constructor(renderer, shared) {
    this.renderer = renderer;
    this.shared = shared;
    this.under = new Scene();
    this.fish = new Group();
    this.shadows = Array.from({ length: MAX_SHADOWS }, () => new Vector4());

    this.bedMaterial = new ShaderMaterial({
      vertexShader: planeVertex,
      uniforms: {
        ...shared,
        uBed: { value: null },
        uShadows: { value: this.shadows },
        uSun: { value: palette.sun },
      },
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec2 vWorld;
        uniform sampler2D uBed;
        uniform vec4 uShadows[${MAX_SHADOWS}];
        uniform vec3 uSun;
        ${noise}
        ${waterSlope}
        // Distance to the nearest of a set of drifting points: its ridges form
        // the net of light that sun makes on a pond bed.
        float cells(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          float d = 1.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(x, y);
            vec2 o = 0.5 + 0.42 * sin(uTime * 0.7 + 6.2831 * hash2(i + g));
            vec2 r = g + o - f;
            d = min(d, dot(r, r));
          }
          return sqrt(d);
        }
        float caustic(vec2 p) {
          p += 0.22 * vec2(sin(p.y * 1.9 + uTime * 0.4), cos(p.x * 1.7 - uTime * 0.35));
          float net = min(cells(p * 0.95), cells(p * 1.35 + 4.7) * 1.08);
          return pow(smoothstep(0.12, 0.86, net), 3.2) * 1.6;
        }
        void main() {
          vec3 col = texture2D(uBed, vUv).rgb;
          vec2 slope = waterSlope(vWorld);
          float light = caustic(vWorld + slope * 1.6);
          float shade = 1.0;
          for (int i = 0; i < ${MAX_SHADOWS}; i++) {
            vec4 s = uShadows[i];
            float d = length(vWorld - s.xy - vec2(0.42, -0.5));
            shade *= 1.0 - 0.72 * s.w * (1.0 - smoothstep(s.z * 0.78, s.z * 1.12, d));
          }
          col *= mix(0.32, 1.0, shade);
          col += uSun * min(light, 1.3) * 0.62 * shade;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.bed = new Mesh(new PlaneGeometry(1, 1), this.bedMaterial);
    this.bed.position.z = -1;
    this.under.add(this.bed, this.fish);

    this.surfaceMaterial = new ShaderMaterial({
      // Always the backdrop, so a tilting pad never cuts into it
      depthTest: false,
      depthWrite: false,
      vertexShader: planeVertex,
      uniforms: {
        ...shared,
        uUnder: { value: null },
        uDeep: { value: palette.deep },
        uJade: { value: palette.jade },
        uSun: { value: palette.sun },
      },
      fragmentShader: /* glsl */ `
        varying vec2 vWorld;
        uniform sampler2D uUnder;
        uniform vec3 uDeep, uJade, uSun;
        ${noise}
        ${waterSlope}
        void main() {
          vec2 slope = waterSlope(vWorld);
          vec2 uv = vWorld / uSize + 0.5;
          vec2 bend = slope * vec2(uSize.y / uSize.x, 1.0) * 0.075;
          vec3 bed = texture2D(uUnder, clamp(uv + bend, 0.002, 0.998)).rgb;

          // Deeper toward the edges, with a slow drift of murk
          float edge = length((uv - 0.5) * vec2(1.05, 1.0)) * 1.45;
          float murk = fbm(vWorld * 0.28 + uTime * 0.02);
          float depth = clamp(0.48 + edge * edge * 0.34 + (murk - 0.5) * 0.4, 0.36, 0.9);
          vec3 tint = mix(uJade, uDeep, smoothstep(0.2, 0.95, edge + murk * 0.35));
          vec3 col = mix(bed * vec3(0.42, 1.18, 1.08), tint, depth);

          // Soft sky and leaf-shade reflections that slide over the surface
          float sky = fbm(vWorld * 0.42 + slope * 2.4 + vec2(uTime * 0.035, 4.0));
          col += vec3(0.30, 0.52, 0.50) * smoothstep(0.5, 0.85, sky) * 0.13;

          vec3 n = normalize(vec3(slope * 1.7, 1.0));
          float glint = pow(max(dot(n, normalize(vec3(-0.26, 0.34, 1.0))), 0.0), 260.0);
          col += uSun * glint * 0.75;
          col += vec3(0.35, 0.75, 0.66) * clamp(dot(slope, vec2(-0.5, 0.7)), -0.15, 0.5) * 1.1;

          gl_FragColor = vec4(max(col, 0.0), 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    this.surface = new Mesh(new PlaneGeometry(1, 1), this.surfaceMaterial);
    this.surface.renderOrder = -1;
  }

  resize(W, H, pixels) {
    for (const mesh of [this.bed, this.surface]) mesh.scale.set(W, H, 1);
    // Overscan so the bed, being lower, still fills the view
    this.bed.scale.multiplyScalar(1.04);
    const aspect = W / H;
    if (this.aspect !== aspect) {
      this.aspect = aspect;
      this.pebbles?.dispose();
      this.pebbles = bakePebbles(this.renderer, aspect);
      this.bedMaterial.uniforms.uBed.value = this.pebbles.texture;
    }
    this.target?.dispose();
    this.target = new WebGLRenderTarget(Math.round(pixels.x * 0.66), Math.round(pixels.y * 0.66), {
      type: HalfFloatType,
      depthBuffer: false,
    });
    this.surfaceMaterial.uniforms.uUnder.value = this.target.texture;
  }

  renderUnder(camera) {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(this.under, camera);
    this.renderer.setRenderTarget(null);
  }

  dispose() {
    this.target?.dispose();
    this.pebbles?.dispose();
    this.bedMaterial.dispose();
    this.surfaceMaterial.dispose();
  }
}
