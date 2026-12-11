window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.water_ripples = {
  id: "water_ripples",
  title: "Water Ripples",
  icon: "🌊",
  desc: "Walk across the floor to create water waves",
  ripples: [],
  frame: 0,
  init() {
    this.ripples = [];
    this.frame = 0;
  },
  update(ctx, w, h, inputs, addScore, level) {
    this.frame++;
    if (this.frame % 4 === 0) {
      for (const p of inputs) {
        const hue = (190 + (level - 1) * 35) % 360;
        this.ripples.push({ x: p.x * w, y: p.y * h, r: 10, alpha: 0.9, hue });
        addScore(2, p.x);
        if (this.frame % 16 === 0) window.SFX.pop();
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 3.5 + (level - 1) * 0.5;
      rp.alpha -= 0.018;
      if (rp.alpha <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = `hsla(${rp.hue}, 90%, 60%, ${rp.alpha})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
};