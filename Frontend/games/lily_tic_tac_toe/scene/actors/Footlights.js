import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { palette } from '../palette.js';
import { planeVertex } from '../shaders/common.js';

const MAX = 8;

/** A soft pool of light under each person, in the colour of whose turn it is. */
export class Footlights {
  constructor(parent) {
    const plane = new PlaneGeometry(1.5, 1.5);
    this.color = palette.neutral.clone();
    this.lights = Array.from({ length: MAX }, () => {
      const material = new ShaderMaterial({
        vertexShader: planeVertex,
        uniforms: { uColor: { value: this.color }, uOn: { value: 0 } },
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform vec3 uColor;
          uniform float uOn;
          void main() {
            float d = length(vUv - 0.5) * 2.0;
            float ring = exp(-pow((d - 0.52) * 13.0, 2.0)) * 0.75;
            float pool = exp(-d * d * 7.0) * 0.4;
            gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.45), (ring + pool) * uOn);
            #include <colorspace_fragment>
          }
        `,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });
      const mesh = new Mesh(plane, material);
      mesh.renderOrder = 8;
      mesh.position.z = 0.02;
      mesh.visible = false;
      parent.add(mesh);
      return { mesh, on: 0 };
    });
  }

  update(dt, points, color) {
    this.color.lerp(color, 1 - Math.exp(-dt * 6));
    this.lights.forEach((light, i) => {
      const p = points[i];
      if (p) {
        light.mesh.position.x = p.x;
        light.mesh.position.y = p.y;
      }
      light.on += ((p ? 1 : 0) - light.on) * (1 - Math.exp(-dt * 10));
      light.mesh.visible = light.on > 0.02;
      light.mesh.material.uniforms.uOn.value = light.on;
    });
  }
}
