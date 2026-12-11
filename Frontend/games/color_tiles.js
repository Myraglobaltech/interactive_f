window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.color_tiles = {
  id: "color_tiles",
  title: "Color Tiles",
  icon: "🟦",
  desc: "Light up floor tiles as you step on them",
  cols: 8,
  rows: 5,
  grid: [],
  init() {
    this.grid = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => ({ glow: 0, hue: 200 }))
    );
  },
  update(ctx, w, h, inputs, addScore, level) {
    const cw = w / this.cols, ch = h / this.rows;
    const fadeSpeed = 0.012 + (level - 1) * 0.004;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = this.grid[r][c];
        const x = c * cw, y = r * ch;
        const centerXNorm = (c + 0.5) / this.cols;

        const stepped = inputs.some(p => {
          const px = p.x * w, py = p.y * h;
          return px >= x && px <= x + cw && py >= y && py <= y + ch;
        });

        if (stepped) {
          if (cell.glow < 0.25) {
            window.SFX.pop();
            addScore(10, centerXNorm);
          }
          cell.glow = 1.0;
          cell.hue = (r * 45 + c * 30 + Date.now() * 0.05) % 360;
        } else {
          cell.glow = Math.max(0, cell.glow - fadeSpeed);
        }

        ctx.fillStyle = cell.glow > 0
          ? `hsla(${cell.hue}, 85%, 55%, ${cell.glow * 0.85})`
          : "rgba(15, 23, 42, 0.5)";
        ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
        ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
      }
    }
  }
};