export const planeVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const fullscreenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const noise = /* glsl */ `
  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i).x, hash2(i + vec2(1, 0)).x, f.x),
               mix(hash2(i + vec2(0, 1)).x, hash2(i + vec2(1, 1)).x, f.x), f.y);
  }
  float fbm(vec2 p) {
    return vnoise(p) * 0.55 + vnoise(p * 2.03 + 7.1) * 0.29 + vnoise(p * 4.1 + 3.7) * 0.16;
  }
`;

/** Slope of the water at a floor position: footsteps plus a light breeze. */
export const waterSlope = /* glsl */ `
  uniform sampler2D uRipple;
  uniform vec2 uTexel;
  uniform vec2 uSize;
  uniform float uTime;
  vec2 waterSlope(vec2 world) {
    vec2 uv = world / uSize + 0.5;
    float l = texture2D(uRipple, uv - vec2(uTexel.x, 0.0)).r;
    float r = texture2D(uRipple, uv + vec2(uTexel.x, 0.0)).r;
    float b = texture2D(uRipple, uv - vec2(0.0, uTexel.y)).r;
    float t = texture2D(uRipple, uv + vec2(0.0, uTexel.y)).r;
    vec2 breeze = vec2(
      cos(world.x * 1.7 + world.y * 0.9 + uTime * 0.9) + 0.6 * cos(world.x * 3.1 - world.y * 2.3 - uTime * 1.3),
      cos(world.y * 1.9 - world.x * 0.7 + uTime * 0.8) + 0.6 * cos(world.y * 2.9 + world.x * 2.1 + uTime * 1.1)
    ) * 0.02;
    vec2 steps = vec2(l - r, b - t) * 2.2;
    // Soften the steepest slopes so splashes stay glassy
    return steps / (1.0 + length(steps) * 1.6) + breeze;
  }
`;
