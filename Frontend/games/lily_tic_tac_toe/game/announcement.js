import { config } from '../config.js';

export function announcement({ mode, winner }) {
  if (!winner) return config.text.draw;
  return (mode === 'computer' ? config.text.soloWin : config.text.win)[winner];
}
