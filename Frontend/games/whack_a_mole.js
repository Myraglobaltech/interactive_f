window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.whack_a_mole = {
  id: "whack_a_mole",
  title: "Whack-A-Mole",
  icon: "🐹",
  desc: "Stomp on popping moles before they hide",
  holes: [],
  init() {
    this.holes = [];
    const cols = 4, rows = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.holes.push({
          x: (c + 0.5) / cols,
          y: (r + 0.5) / rows,
          active: false,
          timer: Math.floor(Math.random() * 80)
        });
      }
    }
  },
  update(ctx, w, h, inputs, addScore, level) {
    // Higher level = moles hide faster
    const visibleDuration = Math.max(40, 115 - (level - 1) * 15);

    for (const hole of this.holes) {
      const hx = hole.x * w, hy = hole.y * h;
      hole.timer--;
      if (hole.timer <= 0) {
        hole.active = !hole.active;
        hole.timer = hole.active ? visibleDuration : 35 + Math.floor(Math.random() * 90);
      }

      ctx.beginPath();
      ctx.arc(hx, hy, 48, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 4;
      ctx.fill();
      ctx.stroke();

      if (hole.active) {
        ctx.beginPath();
        ctx.arc(hx, hy, 36, 0, Math.PI * 2);
        ctx.fillStyle = "#f59e0b";
        ctx.fill();

        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.arc(hx - 10, hy - 6, 5, 0, Math.PI * 2);
        ctx.arc(hx + 10, hy - 6, 5, 0, Math.PI * 2);
        ctx.fill();

        if (inputs.some(p => Math.hypot(hx - p.x * w, hy - p.y * h) < 55)) {
          window.SFX.stomp();
          addScore(15, hole.x);
          hole.active = false;
          hole.timer = 50;
        }
      }
    }
  }
};