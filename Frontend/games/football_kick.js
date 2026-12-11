window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.football_kick = {
  id: "football_kick",
  title: "Football Kick",
  icon: "⚽",
  desc: "Kick the ball into the glowing goal!",
  ball: { x: 0.5, y: 0.5, vx: 0, vy: 0, r: 34, lastKickerX: 0.5 },
  trail: [],
  particles: [],
  goalFlash: 0,
  goalText: "",
  spin: 0,
  init() {
    this.ball = { x: 0.5, y: 0.5, vx: 0, vy: 0, r: 34, lastKickerX: 0.5 };
    this.trail = [];
    this.particles = [];
    this.goalFlash = 0;
    this.goalText = "";
    this.spin = 0;
  },
  update(ctx, w, h, inputs, addScore, level) {
    const b = this.ball;
    // Higher level = slightly smaller goal opening
    const goalSpan = Math.max(0.2, 0.42 - (level - 1) * 0.04);
    const goalStart = 0.5 - goalSpan / 2;
    const goalEnd = 0.5 + goalSpan / 2;

    const goalTop = h * goalStart;
    const goalHeight = h * goalSpan;
    this.drawGoal(ctx, w - 18, goalTop, 18, goalHeight, "#38bdf8", false);
    this.drawGoal(ctx, 0, goalTop, 18, goalHeight, "#f472b6", true);

    for (const p of inputs) {
      const px = p.x * w, py = p.y * h;
      const bx = b.x * w, by = b.y * h;
      const dx = bx - px, dy = by - py;
      const dist = Math.hypot(dx, dy);
      if (dist < b.r + 30 && dist > 0) {
        window.SFX.kick();
        b.vx = (dx / dist) * 0.02;
        b.vy = (dy / dist) * 0.02;
        b.lastKickerX = p.x;
        this.spawnParticles(px, py, p.x < 0.5 ? "#f472b6" : "#38bdf8");
      }
    }

    b.x += b.vx;
    b.y += b.vy;
    this.spin += Math.hypot(b.vx, b.vy) * 35;
    this.trail.unshift({ x: b.x, y: b.y, age: 0 });
    if (this.trail.length > 10) this.trail.pop();
    for (const point of this.trail) point.age += 0.08;
    this.trail = this.trail.filter((point) => point.age < 1);
    b.vx *= 0.96;
    b.vy *= 0.96;

    // Goal Checks
    if (b.x > 0.95 && b.y > goalStart && b.y < goalEnd) {
      window.SFX.goal();
      addScore(50, 0.2); // Scores for Left/P1 team
      this.goalEffect(w, h, "#38bdf8", "GOAL!");
      this.ball = { x: 0.5, y: 0.5, vx: 0, vy: 0, r: 34, lastKickerX: 0.5 };
      this.trail = [];
      return;
    }
    if (b.x < 0.05 && b.y > goalStart && b.y < goalEnd) {
      window.SFX.goal();
      addScore(50, 0.8); // Scores for Right/P2 team (or Single player)
      this.goalEffect(w, h, "#f472b6", "GOAL!");
      this.ball = { x: 0.5, y: 0.5, vx: 0, vy: 0, r: 34, lastKickerX: 0.5 };
      this.trail = [];
      return;
    }

    if (b.x < 0.04 || b.x > 0.96) b.vx *= -1;
    if (b.y < 0.05 || b.y > 0.95) b.vy *= -1;

    this.drawBall(ctx, b.x * w, b.y * h, b.r);
    this.drawParticles(ctx);
    if (this.goalFlash > 0) {
      ctx.save();
      ctx.globalAlpha = this.goalFlash * 0.22;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `900 ${Math.min(w, h) * 0.14}px system-ui`;
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 28;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(20,83,45,0.85)";
      ctx.lineWidth = 12;
      ctx.strokeText(this.goalText, w / 2, h / 2);
      ctx.fillText(this.goalText, w / 2, h / 2);
      ctx.restore();
      this.goalFlash = Math.max(0, this.goalFlash - 1 / 60);
    }
  },

  drawGoal(ctx, x, y, depth, height, color, leftSide) {
    ctx.save();
    ctx.fillStyle = "rgba(3, 20, 10, 0.42)";
    ctx.fillRect(leftSide ? x : x - depth, y + height * 0.92, depth + 24, height * 0.18);

    ctx.fillStyle = "rgba(255, 255, 255, 0.10)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillRect(leftSide ? x : x - depth, y, depth + 24, height);
    ctx.strokeRect(leftSide ? x : x - depth, y, depth + 24, height);
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "rgba(220, 252, 231, 0.62)";
    ctx.lineWidth = 2;
    for (let gy = y + 12; gy < y + height; gy += 16) {
      ctx.beginPath();
      ctx.moveTo(leftSide ? x : x - depth, gy);
      ctx.lineTo(leftSide ? x + depth + 24 : x + 24, gy);
      ctx.stroke();
    }
    for (let gx = leftSide ? x + 6 : x - depth + 6; gx < x + depth + 24; gx += 16) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + height);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawBall(ctx, x, y, r) {
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const point = this.trail[i];
      ctx.globalAlpha = (1 - point.age) * 0.12;
      ctx.fillStyle = "#dff7ea";
      ctx.beginPath();
      ctx.arc(point.x * ctx.canvas.width, point.y * ctx.canvas.height, r * (1 - point.age * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(0, 20, 8, 0.38)";
    ctx.beginPath();
    ctx.ellipse(x + r * 0.12, y + r * 0.78, r * 0.92, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    const ballGradient = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.12, x, y, r);
    ballGradient.addColorStop(0, "#ffffff");
    ballGradient.addColorStop(0.55, "#eef4ef");
    ballGradient.addColorStop(1, "#9ba7a1");
    ctx.fillStyle = ballGradient;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#314039";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.spin);
    ctx.fillStyle = "#18251f";
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.42);
    for (let i = 1; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI * 2 / 5;
      ctx.lineTo(Math.cos(angle) * r * (i % 2 ? 0.45 : 0.25),
        Math.sin(angle) * r * (i % 2 ? 0.45 : 0.25));
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(49,64,57,0.68)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5 + this.spin * 0.04;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * r * 0.25, Math.sin(angle) * r * 0.25);
      ctx.lineTo(Math.cos(angle) * r * 0.82, Math.sin(angle) * r * 0.82);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - r * 0.43, r * 0.18, r * 0.10, -0.7, 0, Math.PI * 2);
    ctx.fill();
  },

  spawnParticles(x, y, color) {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 220;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
        color
      });
    }
  },

  goalEffect(w, h, color, text) {
    this.goalText = text;
    this.goalFlash = 1;
    for (let i = 0; i < 60; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 480;
      this.particles.push({
        x: w / 2,
        y: h / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life: 0.8 + Math.random() * 0.8,
        color: i % 2 ? color : "#facc15"
      });
    }
  },

  drawParticles(ctx) {
    for (const particle of this.particles) {
      particle.age += 1 / 60;
      particle.x += particle.vx / 60;
      particle.y += particle.vy / 60;
      particle.vy += 260 / 60;
      ctx.globalAlpha = Math.max(0, 1 - particle.age / particle.life);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 5 + (1 - particle.age / particle.life) * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((particle) => particle.age < particle.life);
  }
};