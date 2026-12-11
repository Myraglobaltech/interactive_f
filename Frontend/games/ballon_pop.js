window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.balloon_pop = {
  id: "balloon_pop",
  title: "Balloon Pop",
  icon: "🎈",
  desc: "Pop rising balloons before they float away",
  balloons: [],
  init() {
    this.balloons = [];
    for (let i = 0; i < 7; i++) this.spawn(true);
  },
  spawn(randomY = false) {
    this.balloons.push({
      x: 0.08 + Math.random() * 0.84,
      y: randomY ? Math.random() : 1.08,
      speed: 0.002 + Math.random() * 0.0025,
      r: 38,
      color: `hsl(${Math.floor(Math.random() * 360)}, 80%, 58%)`
    });
  },
  update(ctx, w, h, inputs, addScore, level) {
    const speedMult = 1 + (level - 1) * 0.25;

    for (let i = this.balloons.length - 1; i >= 0; i--) {
      const b = this.balloons[i];
      b.y -= b.speed * speedMult;
      const bx = b.x * w, by = b.y * h;

      ctx.beginPath();
      ctx.ellipse(bx, by, b.r * 0.85, b.r, 0, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.fill();

      const hit = inputs.some(p => Math.hypot(bx - p.x * w, by - p.y * h) < b.r + 25);
      if (hit) {
        window.SFX.pop();
        addScore(10, b.x);
        this.balloons.splice(i, 1);
        this.spawn(false);
      } else if (b.y < -0.1) {
        this.balloons.splice(i, 1);
        this.spawn(false);
      }
    }
  }
};