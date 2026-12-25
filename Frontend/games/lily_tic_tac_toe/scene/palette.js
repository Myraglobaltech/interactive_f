import { Color } from 'three';

const c = (hex) => new Color(hex);

export const palette = {
  deep: c('#044e5c'),
  jade: c('#0a9a92'),
  sun: c('#fff0c2'),
  ivory: c('#fff6dc'),
  ink: c('#04302f'),
  X: { base: c('#fff0c9'), mid: c('#ff86ad'), tip: c('#ff1f6e'), glow: c('#ff4d8d') },
  O: { base: c('#ff8a00'), mid: c('#ffb30f'), tip: c('#ffe95e'), glow: c('#ffc21a') },
  neutral: c('#fff3cf'),
};
