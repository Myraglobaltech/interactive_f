/**
 * Where everything sits, in world units. The floor is always 10 units tall
 * with (0, 0) in the middle and y pointing up, whatever the projector ratio.
 */
export const FLOOR_HEIGHT = 10;

export function makeLayout(aspect) {
  const H = FLOOR_HEIGHT;
  const W = H * aspect;
  const wide = aspect >= 1.3;

  const pitch = wide ? Math.min(3.04, W * 0.218) : Math.min(W / 3.25, H * 0.215);
  const boardY = wide ? 0 : -0.35;
  const cells = Array.from({ length: 9 }, (_, i) => ({
    x: ((i % 3) - 1) * pitch,
    y: boardY + (1 - Math.floor(i / 3)) * pitch,
    r: pitch * 0.455,
  }));

  const sideX = wide ? (pitch * 1.5 + W / 2) / 2 : W * 0.27;
  const sideRoom = wide ? W / 2 - pitch * 1.5 : W * 0.3;
  const sideR = Math.min(1.12, sideRoom * 0.4);
  const score = (dir) =>
    wide
      ? { pad: { x: dir * sideX, y: 1.15, r: sideR }, number: { x: dir * sideX, y: -1.3, h: Math.min(1.7, sideRoom * 0.72), maxWidth: sideRoom * 0.84 } }
      : {
          pad: { x: dir * W * 0.4, y: 1.1, r: Math.min(0.75, W * 0.1) },
          number: { x: dir * W * 0.4, y: -0.6, h: 1.2, maxWidth: W * 0.2 },
        };

  const s = Math.min(1, W / 10.6);
  const menuX = 2.75 * s;
  const textRoom = wide ? 2 * (sideX - sideR - 0.65) : W * 0.88;

  return {
    W,
    H,
    cells,
    score: { X: score(-1), O: score(1) },
    menu: {
      friends: { x: -menuX, y: -1.0, r: 1.75 * s },
      computer: { x: menuX, y: -1.0, r: 1.75 * s },
    },
    menuLabels: {
      friends: { x: -menuX, y: -1.0 - 2.45 * s, h: (wide ? 0.78 : 0.68) * s },
      computer: { x: menuX, y: -1.0 - 2.45 * s, h: (wide ? 0.78 : 0.68) * s },
    },
    title: { x: 0, y: 2.75, h: 2.3, maxWidth: W * 0.86 },
    home: { x: -W / 2 + 0.95, y: -H / 2 + 0.95, r: Math.min(0.62, sideR * 0.7) },
    // The winning line regroups here, above the announcement.
    podium: [-1, 0, 1].map((k) => ({ x: k * pitch, y: 1.35, r: pitch * 0.43 })),
    announce: { x: 0, y: wide ? -3.4 : -1.9, h: 1.95, maxWidth: wide ? W * 0.74 : textRoom },
    announceDraw: { x: 0, y: 0, h: 2.9, maxWidth: textRoom },
  };
}
