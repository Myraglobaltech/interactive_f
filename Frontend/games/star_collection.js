window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.star_collector = {
  id: "star_collector",
  title: "Star Collector",
  icon: "⭐",
  desc: "Collect golden stars as fast as you can",
  stars: [],
  init() {
    this.stars = [];
    for (let i = 0; i < 8; i++) this.spawn();
  },
  spawn() {
    this.stars.push({
      x: 0.08 + Math.random() * 0.84,
      y: 0.08 + Math.random() * 0.84,
      angle: 0,
      life: 240
    });
  },
  update(ctx, w, h, inputs, addScore, level) {
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.angle += 0.05 + (level - 1) * 0.02;
      if (level > 1) s.life -= (level - 1);

      const sx = s.x * w, sy = s.y * h;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(s.angle);
      ctx.fillStyle = "#facc15";
      ctx.shadowBlur = 15;
      ctx.shadowColor = "#facc15";
      ctx.fillRect(-20, -20, 40, 40);
      ctx.restore();

      if (inputs.some(p => Math.hypot(sx - p.x * w, sy - p.y * h) < 48)) {
        window.SFX.pop();
        addScore(20, s.x);
        this.stars.splice(i, 1);
        this.spawn();
      } else if (s.life <= 0) {
        this.stars.splice(i, 1);
        this.spawn();
      }
    }
  }
};