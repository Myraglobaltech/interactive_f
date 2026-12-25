window.FLOOR_GAMES = window.FLOOR_GAMES || {};

window.FLOOR_GAMES.find_me = (() => {
  const LOGICAL_W = 1600;
  const LOGICAL_H = 1000;
  const ICON_TYPES = [
    "flower",
    "bolt",
    "fish",
    "starburst",
    "star",
    "butterfly",
    "heart",
    "sun"
  ];
  const ICON_COLORS = {
    flower: "#f48fb1",
    bolt: "#ffd54f",
    fish: "#b238a8",
    starburst: "#74c0fc",
    star: "#9d4edd",
    butterfly: "#72ebd4",
    heart: "#ff6b6b",
    sun: "#ffa94d"
  };
  const TAU = Math.PI * 2;
  const random = (min, max) => min + Math.random() * (max - min);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const pickRandom = (types, exclude) =>
    types.filter(type => type !== exclude)[Math.floor(Math.random() * (types.length - (exclude ? 1 : 0)))];

  function roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawIcon(ctx, type, radius) {
    const s = radius / 52;
    ctx.save();
    ctx.scale(s, s);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    switch (type) {
      case "flower": {
        ctx.fillStyle = "#f28bb2";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4.2;
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate(TAU * i / 6);
          ctx.beginPath();
          ctx.ellipse(0, -24, 15, 19, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = "#ffe055";
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, TAU);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "bolt": {
        ctx.fillStyle = "#ffd646";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(6, -46);
        ctx.lineTo(-26, 6);
        ctx.lineTo(-2, 6);
        ctx.lineTo(-10, 46);
        ctx.lineTo(28, -8);
        ctx.lineTo(2, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.ellipse(-18, -16, 7, 4, -0.6, 0, TAU);
        ctx.fill();
        break;
      }
      case "fish": {
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4.2;
        ctx.fillStyle = "#70d6e3";
        ctx.beginPath();
        ctx.moveTo(-4, -22);
        ctx.lineTo(14, -40);
        ctx.lineTo(18, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#a8339c";
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-48, -24);
        ctx.lineTo(-42, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(8, 2, 34, 24, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(24, -4, 8.5, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(26, -4, 4, 0, TAU);
        ctx.fill();
        break;
      }
      case "starburst": {
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 3.2;
        for (let i = 0; i < 12; i++) {
          const angle = TAU * i / 12;
          const length = i % 2 === 0 ? 44 : 36;
          const tx = Math.cos(angle) * length;
          const ty = Math.sin(angle) * length;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.fillStyle = "#d9534f";
          ctx.beginPath();
          ctx.arc(tx, ty, 5.2, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = "#7ec8f8";
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, TAU);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "star": {
        ctx.fillStyle = "#9a52db";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const angle = Math.PI * i / 6 - Math.PI / 2;
          const radiusAtPoint = i % 2 === 0 ? 46 : 23;
          const x = Math.cos(angle) * radiusAtPoint;
          const y = Math.sin(angle) * radiusAtPoint;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e5cbf8";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, TAU);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "butterfly": {
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-2, -16);
        ctx.quadraticCurveTo(-10, -34, -18, -36);
        ctx.moveTo(2, -16);
        ctx.quadraticCurveTo(10, -34, 18, -36);
        ctx.stroke();
        ctx.fillStyle = "#74e8d2";
        ctx.beginPath();
        ctx.ellipse(-24, -10, 24, 17, -0.35, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(24, -10, 24, 17, 0.35, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#8ef0c0";
        ctx.beginPath();
        ctx.ellipse(-18, 18, 17, 14, 0.4, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(18, 18, 17, 14, -0.4, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#4e342e";
        ctx.beginPath();
        ctx.ellipse(0, 4, 6.5, 22, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "heart": {
        ctx.fillStyle = "#ff6b7d";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(0, 38);
        ctx.bezierCurveTo(-48, 10, -48, -34, -18, -36);
        ctx.bezierCurveTo(-4, -37, 0, -22, 0, -18);
        ctx.bezierCurveTo(0, -22, 4, -37, 18, -36);
        ctx.bezierCurveTo(48, -34, 48, 10, 0, 38);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "sun":
      default: {
        ctx.fillStyle = "#ffb238";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let i = 0; i < 20; i++) {
          const angle = Math.PI * i / 10;
          const radiusAtPoint = i % 2 === 0 ? 45 : 31;
          const x = Math.cos(angle) * radiusAtPoint;
          const y = Math.sin(angle) * radiusAtPoint;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffe055";
        ctx.beginPath();
        ctx.arc(0, 0, 23, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const game = {
    id: "find_me",
    title: "Find Me!",
    icon: "🔎",
    desc: "Find the matching icon with floor movement; play solo or with a partner",
    duration: 60,
    audio: window.FIND_ME_SFX,

    init() {
      this.elapsed = 0;
      this.lastUpdate = performance.now() / 1000;
      this.playerCount = window.gameMode === "multi" ? 2 : 1;
      this.scores = [0, 0];
      this.streaks = [0, 0];
      this.scorePop = [0, 0];
      this.targetTypes = [
        pickRandom(ICON_TYPES, null) || "starburst",
        pickRandom(ICON_TYPES, null) || "flower"
      ];
      this.items = [];
      this.pointers = new Map();
      this.particles = [];
      this.ripples = [];
      this.floatingTexts = [];
      this.lastPointerCleanup = performance.now();
      for (let player = 0; player < this.playerCount; player++) {
        this.populatePlayer(player);
      }
      window.FIND_ME_SFX?.setMuted(Boolean(window.SFX?.muted));
      window.FIND_ME_SFX?.playStart();
      window.FIND_ME_SFX?.startMusic();
    },

    stop() {
      window.FIND_ME_SFX?.stopMusic();
      this.items = [];
      this.pointers.clear();
      this.particles = [];
      this.ripples = [];
      this.floatingTexts = [];
    },

    populatePlayer(playerIndex) {
      this.items = this.items.filter(item => item.playerIndex !== playerIndex);
      const isTwoPlayer = this.playerCount === 2;
      const targetType = this.targetTypes[playerIndex];
      const count = isTwoPlayer ? 5 : 6;
      const radius = isTwoPlayer ? 50 : 56;
      const bounds = isTwoPlayer
        ? playerIndex === 0
          ? { minX: 165, maxX: 715, minY: 185, maxY: 730 }
          : { minX: 885, maxX: 1435, minY: 185, maxY: 730 }
        : { minX: 210, maxX: 1390, minY: 180, maxY: 760 };
      const exclusions = isTwoPlayer
        ? playerIndex === 0
          ? [{ x: 125, y: 865, r: 155 }, { x: 645, y: 825, r: 185 }]
          : [{ x: 1475, y: 865, r: 155 }, { x: 955, y: 825, r: 185 }]
        : [{ x: 135, y: 855, r: 170 }, { x: 1355, y: 755, r: 235 }];

      const decoys = ICON_TYPES.filter(type => type !== targetType).sort(() => Math.random() - 0.5);
      const types = [targetType, ...decoys.slice(0, count - 1)].sort(() => Math.random() - 0.5);
      const placed = [];

      for (let i = 0; i < types.length; i++) {
        let point = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
        for (let attempt = 0; attempt < 80; attempt++) {
          const candidate = {
            x: random(bounds.minX, bounds.maxX),
            y: random(bounds.minY, bounds.maxY)
          };
          const dx = (candidate.x - LOGICAL_W / 2) / 840;
          const domeTop = 760 - 740 * Math.sqrt(Math.max(0, 1 - dx * dx));
          if (candidate.y < domeTop + 75) continue;
          if (exclusions.some(exclusion => distance(candidate, exclusion) < exclusion.r + radius)) continue;
          if (placed.some(other => distance(candidate, other) < (isTwoPlayer ? 145 : 185))) continue;
          point = candidate;
          break;
        }
        const item = {
          ...point,
          playerIndex,
          type: types[i],
          isTarget: types[i] === targetType,
          radius,
          scale: 0.05,
          phase: random(0, TAU),
          hoverProgress: 0,
          shakeTimer: 0,
          graceTimer: 0.25
        };
        placed.push(item);
        this.items.push(item);
      }
    },

    update(ctx, width, height, inputs, addScore, _level, _endGame, options = {}) {
      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(1 / 240, now - this.lastUpdate));
      this.lastUpdate = now;
      this.elapsed += dt;
      this.timeLeft = Number.isFinite(options.timeLeft) ? options.timeLeft : this.timeLeft;
      this.totalTime = Number.isFinite(options.totalTime) ? options.totalTime : (this.totalTime || 60);
      this.scorePop = this.scorePop.map(pop => Math.max(0, pop - dt * 4));

      const nextPointers = new Map();
      (inputs || []).forEach((point, index) => {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
        const x = point.x * LOGICAL_W;
        const y = point.y * LOGICAL_H;
        const id = `find-me-${index}`;
        const previous = this.pointers.get(id);
        const lastRipple = previous?.lastRipple || 0;
        if (previous && distance(previous, { x, y }) > 32 && now - lastRipple > 0.18) {
          this.ripples.push({
            x,
            y,
            radius: 18,
            alpha: 0.55,
            lineWidth: 4,
            color: "rgba(126, 82, 232, 0.55)"
          });
          nextPointers.set(id, { x, y, updatedAt: now, lastRipple: now });
        } else {
          nextPointers.set(id, {
            x,
            y,
            updatedAt: now,
            lastRipple: previous ? lastRipple : now
          });
        }
      });
      this.pointers = nextPointers;

      for (const [id, pointer] of this.pointers.entries()) {
        if (now - pointer.updatedAt > 0.45) {
          this.pointers.delete(id);
        }
      }

      this.updateEffects(dt);
      this.updateItems(dt, addScore);
      this.draw(ctx, width, height);
    },

    updateEffects(dt) {
      this.ripples.forEach(ripple => {
        ripple.radius += dt * 155;
        ripple.alpha -= dt * 1.15;
      });
      this.ripples = this.ripples.filter(ripple => ripple.alpha > 0);

      this.particles.forEach(particle => {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.alpha -= particle.decay * dt;
      });
      this.particles = this.particles.filter(particle => particle.alpha > 0);

      this.floatingTexts.forEach(text => {
        text.y += text.vy * dt;
        text.alpha -= dt * 1.3;
      });
      this.floatingTexts = this.floatingTexts.filter(text => text.alpha > 0);
    },

    updateItems(dt, addScore) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        item.scale = Math.min(1, item.scale + dt * 5.5);
        item.graceTimer = Math.max(0, item.graceTimer - dt);
        item.shakeTimer = Math.max(0, item.shakeTimer - dt);

        let stepped = false;
        if (item.graceTimer <= 0) {
          const hitRadius = item.isTarget ? item.radius + 32 : item.radius + 16;
          for (const pointer of this.pointers.values()) {
            if (this.playerCount === 2) {
              const pointerPlayer = pointer.x < LOGICAL_W / 2 ? 0 : 1;
              if (pointerPlayer !== item.playerIndex) continue;
            }
            if (distance(pointer, item) <= hitRadius) {
              stepped = true;
              break;
            }
          }
        }

        if (stepped) {
          item.hoverProgress = Math.min(1, item.hoverProgress + dt / (item.isTarget ? 0.1 : 0.24));
          if (item.hoverProgress >= 1) {
            if (item.isTarget) {
              this.handleMatch(item, addScore);
              break;
            }
            item.hoverProgress = 0;
            item.shakeTimer = 0.35;
            item.graceTimer = 0.35;
            window.FIND_ME_SFX?.playWrong();
            this.ripples.push({
              x: item.x,
              y: item.y,
              radius: item.radius,
              alpha: 0.65,
              lineWidth: 5,
              color: "rgba(220, 65, 65, 0.7)"
            });
          }
        } else {
          item.hoverProgress = Math.max(0, item.hoverProgress - dt * 4);
        }
      }
    },

    handleMatch(item, addScore) {
      const playerIndex = item.playerIndex;
      this.scores[playerIndex] += 1;
      this.streaks[playerIndex] += 1;
      this.scorePop[playerIndex] = 1;
      addScore?.(1, playerIndex === 1 ? 0.75 : 0.25);
      window.FIND_ME_SFX?.playMatch(this.streaks[playerIndex]);

      const burstColor = ICON_COLORS[item.type] || "#ffe54f";
      for (let k = 0; k < 16; k++) {
        const angle = TAU * k / 16 + random(-0.2, 0.2);
        const speed = random(110, 320);
        this.particles.push({
          x: item.x,
          y: item.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: random(6, 13),
          alpha: 1,
          decay: random(1.4, 2.2),
          color: k % 2 === 0 ? burstColor : "#ffe54f"
        });
      }
      this.ripples.push({
        x: item.x,
        y: item.y,
        radius: item.radius,
        alpha: 0.9,
        lineWidth: 8,
        color: "#7e52e8"
      });
      this.floatingTexts.push({
        x: item.x,
        y: item.y - 30,
        text: "+1",
        color: "#ffe54f",
        alpha: 1,
        vy: -85
      });
      this.targetTypes[playerIndex] = pickRandom(ICON_TYPES, this.targetTypes[playerIndex]);
      this.populatePlayer(playerIndex);
    },

    draw(ctx, width, height) {
      ctx.save();
      ctx.scale(width / LOGICAL_W, height / LOGICAL_H);

      ctx.fillStyle = "#5588d6";
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      ctx.fillStyle = "#d6ef56";
      ctx.beginPath();
      ctx.ellipse(LOGICAL_W / 2, 760, 865, 765, 0, Math.PI, 0, false);
      ctx.lineTo(LOGICAL_W + 70, LOGICAL_H + 20);
      ctx.lineTo(-70, LOGICAL_H + 20);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(34, 48, 86, 0.45)";
      ctx.fillRect(0, 0, LOGICAL_W, 18);
      const totalTime = Number.isFinite(this.totalTime) && this.totalTime > 0
        ? this.totalTime
        : 60;
      const timeLeft = Number.isFinite(this.timeLeft) ? this.timeLeft : totalTime;
      const ratio = Math.max(0, Math.min(1, timeLeft / totalTime));
      ctx.fillStyle = "#7e52e8";
      ctx.fillRect(0, 0, LOGICAL_W * ratio, 18);
      ctx.save();
      ctx.font = '900 34px "Trebuchet MS", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#18181b";
      ctx.fillText(`TIME ${Math.max(0, Math.ceil(timeLeft))}`, LOGICAL_W / 2, 54);
      ctx.restore();

      if (this.playerCount === 2) {
        ctx.save();
        ctx.strokeStyle = "rgba(120, 146, 38, 0.45)";
        ctx.lineWidth = 6;
        ctx.setLineDash([22, 18]);
        ctx.beginPath();
        ctx.moveTo(LOGICAL_W / 2, 110);
        ctx.lineTo(LOGICAL_W / 2, LOGICAL_H - 20);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '900 26px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(124, 58, 237, 0.7)";
        ctx.fillText("PLAYER 1 ZONE", 465, 138);
        ctx.fillStyle = "rgba(14, 116, 144, 0.75)";
        ctx.fillText("PLAYER 2 ZONE", 1135, 138);
        ctx.restore();
      }

      this.ripples.forEach(ripple => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ripple.alpha);
        ctx.strokeStyle = ripple.color || "#94b234";
        ctx.lineWidth = ripple.lineWidth || 5;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, ripple.radius, 0, TAU);
        ctx.stroke();
        ctx.restore();
      });

      this.items.forEach(item => {
        if (item.scale <= 0.01) return;
        ctx.save();
        const bob = Math.sin(this.elapsed * 2.6 + item.phase) * 4;
        const shakeX = item.shakeTimer > 0 ? Math.sin(this.elapsed * 55) * 9 : 0;
        const x = item.x + shakeX;
        const y = item.y + bob;
        ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
        ctx.beginPath();
        ctx.ellipse(x, item.y + item.radius * 0.92, item.radius * 0.72 * item.scale, item.radius * 0.22 * item.scale, 0, 0, TAU);
        ctx.fill();
        if (item.hoverProgress > 0.02) {
          ctx.strokeStyle = item.isTarget ? "rgba(125, 82, 232, 0.85)" : "rgba(220, 60, 60, 0.55)";
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(x, y, item.radius + 16, -Math.PI / 2, -Math.PI / 2 + TAU * item.hoverProgress);
          ctx.stroke();
        }
        ctx.translate(x, y);
        ctx.scale(item.scale * (1 + item.hoverProgress * 0.14), item.scale * (1 + item.hoverProgress * 0.14));
        drawIcon(ctx, item.type, item.radius);
        ctx.restore();
      });

      this.particles.forEach(particle => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, particle.alpha);
        ctx.fillStyle = particle.color;
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      this.floatingTexts.forEach(text => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, text.alpha);
        ctx.font = '900 42px "Trebuchet MS", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 7;
        ctx.strokeStyle = "#18181b";
        ctx.strokeText(text.text, text.x, text.y);
        ctx.fillStyle = text.color;
        ctx.fillText(text.text, text.x, text.y);
        ctx.restore();
      });

      this.drawHud(ctx);

      this.pointers.forEach(pointer => {
        ctx.save();
        ctx.translate(pointer.x, pointer.y);
        const isP2 = this.playerCount === 2 && pointer.x >= LOGICAL_W / 2;
        ctx.strokeStyle = isP2 ? "#0ea5e9" : "#7e52e8";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 28 + Math.sin(this.elapsed * 8) * 3, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    },

    drawHud(ctx) {
      if (this.playerCount === 1) {
        this.drawScoreCircle(ctx, 135, 855, 92, this.scores[0], this.scorePop[0], "#c69ce6", null);
        this.drawTarget(ctx, 1355, 755, 165, this.targetTypes[0], null);
      } else {
        this.drawScoreCircle(ctx, 125, 865, 82, this.scores[0], this.scorePop[0], "#c69ce6", "P1");
        this.drawTarget(ctx, 645, 825, 122, this.targetTypes[0], "P1");
        this.drawScoreCircle(ctx, 1475, 865, 82, this.scores[1], this.scorePop[1], "#72d6e8", "P2");
        this.drawTarget(ctx, 955, 825, 122, this.targetTypes[1], "P2");
      }
    },

    drawScoreCircle(ctx, x, y, radius, score, pop, color, tag) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1 + pop * 0.16, 1 + pop * 0.16);
      ctx.fillStyle = "#f5f2d6";
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.72, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.font = `900 ${Math.round(radius * 0.74)}px "Trebuchet MS", system-ui, sans-serif`;
      ctx.fillStyle = "#18181b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(score), 0, tag ? 6 : 2);
      if (tag) {
        ctx.font = `900 ${Math.round(radius * 0.25)}px "Trebuchet MS", system-ui, sans-serif`;
        ctx.fillText(tag, 0, -radius * 0.43);
      }
      ctx.restore();
    },

    drawTarget(ctx, x, y, outerRadius, targetType, tag) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#18181b";
      ctx.beginPath();
      ctx.arc(0, 0, outerRadius, 0, TAU);
      ctx.fill();
      const innerRadius = outerRadius * 0.72;
      const innerY = -outerRadius * 0.08;
      ctx.fillStyle = "#cfe0f5";
      ctx.beginPath();
      ctx.arc(0, innerY, innerRadius, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(0, innerY);
      drawIcon(ctx, targetType, innerRadius * 0.74);
      ctx.restore();
      ctx.font = `900 ${Math.round(outerRadius * (tag ? 0.175 : 0.22))}px "Trebuchet MS", system-ui, sans-serif`;
      ctx.fillStyle = "#ffe54f";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag ? `${tag} FIND ME` : "FIND ME", 0, outerRadius * 0.78);
      ctx.restore();
    }
  };

  return game;
})();
