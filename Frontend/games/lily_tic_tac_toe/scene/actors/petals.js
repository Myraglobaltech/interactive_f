import { BufferAttribute, BufferGeometry, Color } from 'three';

/**
 * One curved petal, base at the origin, growing along +y, cupped toward +z.
 * Colour runs from base to tip with a darker centre vein.
 */
export function petalGeometry({
  length, width, cup = 0.4, curl = 0.15, tip = 1.6, notch = 0, rows = 9, cols = 4, colors,
}) {
  const pos = [];
  const col = [];
  const index = [];
  const c = new Color();
  for (let i = 0; i <= rows; i++) {
    const u = i / rows;
    const half = width * Math.pow(Math.sin(Math.PI * Math.pow(u * 0.965 + 0.035, 1 / tip)), 0.72);
    for (let j = 0; j <= cols; j++) {
      const v = (j / cols) * 2 - 1;
      const reach = notch ? 1 - notch * (1 - Math.abs(v)) * u : 1;
      pos.push(v * half, u * length * reach, cup * half * v * v + curl * length * u * u);
      const t = Math.min(1, u * 1.08);
      if (t < 0.5) c.lerpColors(colors.base, colors.mid, t * 2);
      else c.lerpColors(colors.mid, colors.tip, t * 2 - 1);
      const vein = 1 - 0.14 * Math.exp(-v * v * 14) * (1 - u);
      col.push(c.r * vein, c.g * vein, c.b * vein);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + cols + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
