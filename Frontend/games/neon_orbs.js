window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.neon_orbs = {
  id: "neon_orbs",
  title: "Neon Orbs",
  icon: "🔮",
  desc: "Step on glowing orbs to burst them",
  orbs: [],
  init() {
    this.orbs = [];
    for (let i = 0; i < 6; i++) this.spawn();
  },
  spawn() {
    this.orbs.push({
      x: 0.08 + Math.random() * 0.84,
      y: 0.1 + Math.random() * 0.8,
      vx: (Math.random() - 0.5) * 0.002,
      vy: (Math.random() - 0.5) * 0.002,
      r: 42,
      pulse: Math.random() * 6,
      color: `hsl(${Math.floor(Math.random() * 360)}, 85%, 60%)`
    });
  },
  update(ctx, w, h, inputs, addScore, level) {
    // Level 2+ se orbs move karna shuru karenge
    const speedMult = level > 1 ? (level - 1) * 0.8 : 0;

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.pulse += 0.08;
      o.x += o.vx * speedMult;
      o.y += o.vy * speedMult;

      if (o.x < 0.06 || o.x > 0.94) o.vx *= -1;
      if (o.y < 0.08 || o.y > 0.92) o.vy *= -1;

      const ox = o.x * w, oy = o.y * h;
      const rad = Math.max(24, o.r - (level - 1) * 2) + Math.sin(o.pulse) * 5;

      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.fillStyle = o.color;
      ctx.shadowBlur = 18;
      ctx.shadowColor = o.color;
      ctx.fill();
      ctx.shadowBlur = 0;

      if (inputs.some(p => Math.hypot(ox - p.x * w, oy - p.y * h) < rad + 26)) {
        window.SFX.pop();
        addScore(10, o.x);
        this.orbs.splice(i, 1);
        this.spawn();
      }
    }
  }
};