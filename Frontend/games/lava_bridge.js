const LAVA_BRIDGE_LEVEL_ONE_ROWS = 5;
const LAVA_BRIDGE_LEVEL_ONE_LANES = 3;
const LAVA_BRIDGE_DEFAULT_ROWS = 7;
const LAVA_BRIDGE_DEFAULT_LANES = 4;
const LAVA_BRIDGE_DWELL = 0.35;
window.FLOOR_GAMES = window.FLOOR_GAMES || {};
window.FLOOR_GAMES.lava_bridge = {
  id: "lava_bridge",
  title: "Lava Bridge",
  icon: "🌋",
  desc: "Memorize the glowing route and cross the lava one slab at a time",
  state: "intro",
  stateTime: 0,
  currentLevel: 1,
  rows: LAVA_BRIDGE_LEVEL_ONE_ROWS,
  lanes: LAVA_BRIDGE_LEVEL_ONE_LANES,
  path: [],
  cleared: [],
  nextStep: 0,
  dwell: 0,
  dwellCell: null,
  position: null,
  lastPosition: null,
  players: [],
  order: [],
  currentPlayer: 0,
  particles: [],
  embers: [],
  pops: [],
  cursorRipples: [],
  lastRipplePosition: null,
  rippleTimer: 0,
  shake: 0,
  wrongCell: null,
  decoyCell: null,
  timedOut: false,
  endNotified: false,
  lastUpdate: 0,
  elapsed: 0,
  previewDuration: 3.2,
  crossDuration: 16,

  init() {
    const multiplayer = window.gameMode === "multi";
    this.players = [
      {
        name: window.p1Name || "Player 1",
        color: "#38bdf8",
        lives: 3,
        alive: true
      }
    ];
    if (multiplayer) {
      this.players.push({
        name: window.p2Name || "Player 2",
        color: "#f472b6",
        lives: 3,
        alive: true
      });
    }

    this.order = this.players.map((_, index) => index);
    this.currentPlayer = 0;
    this.particles = [];
    this.pops = [];
    this.cursorRipples = [];
    this.lastRipplePosition = null;
    this.rippleTimer = 0;
    this.shake = 0;
    this.embers = Array.from({ length: 44 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.025 + Math.random() * 0.07,
      size: 1.5 + Math.random() * 3.5,
      phase: Math.random() * Math.PI * 2
    }));
    this.wrongCell = null;
    this.decoyCell = null;
    this.timedOut = false;
    this.endNotified = false;
    this.lastUpdate = 0;
    this.elapsed = 0;
    this.currentLevel = 1;
    this.startTurn();
  },

  setState(state) {
    this.state = state;
    this.stateTime = 0;
  },

  startTurn() {
    while (this.order.length && !this.players[this.order[0]].alive) {
      this.order.shift();
    }
    if (this.order.length === 0) {
      this.order = this.players
        .map((player, index) => player.alive ? index : -1)
        .filter((index) => index >= 0);
    }
    if (this.order.length === 0) {
      this.setState("results");
      return;
    }

    this.currentPlayer = this.order.shift();
    this.rows = this.currentLevel === 1
      ? LAVA_BRIDGE_LEVEL_ONE_ROWS
      : LAVA_BRIDGE_DEFAULT_ROWS;
    this.lanes = this.currentLevel === 1
      ? LAVA_BRIDGE_LEVEL_ONE_LANES
      : LAVA_BRIDGE_DEFAULT_LANES;
    this.createPath();
    this.cleared = [];
    this.nextStep = 0;
    this.dwell = 0;
    this.dwellCell = null;
    this.position = null;
    this.lastPosition = null;
    this.lastRipplePosition = null;
    this.wrongCell = null;
    this.decoyCell = null;
    if (this.currentLevel >= 4) {
      const candidates = [];
      for (let step = 1; step < this.rows - 1; step += 1) {
        for (let lane = 0; lane < this.lanes; lane += 1) {
          if (!this.path.some((entry) => entry.step === step && entry.lane === lane)) {
            candidates.push({ step, lane });
          }
        }
      }
      if (candidates.length) {
        this.decoyCell = candidates[Math.floor(Math.random() * candidates.length)];
      }
    }
    this.timedOut = false;
    this.previewDuration = Math.max(1.7, 3.2 - (this.currentLevel - 1) * 0.18);
    this.crossDuration = Math.max(8, 16 - (this.currentLevel - 1) * 0.7);
    this.goalDuration = Math.max(2, 4 - (this.currentLevel - 1) * 0.1);
    this.setState("intro");
  },

  createPath() {
    this.path = [];
    let lane = Math.floor(Math.random() * this.lanes);
    this.path.push({ step: 0, lane });
    const diagonalUnlocked = this.currentLevel >= 3;

    for (let step = 1; step < this.rows; step += 1) {
      const options = [lane];
      if (diagonalUnlocked) {
        const adjacent = [lane - 1, lane + 1]
          .filter((candidate) => candidate >= 0 && candidate < this.lanes);
        options.push(...adjacent);
      }
      lane = options[Math.floor(Math.random() * options.length)];
      this.path.push({ step, lane });
    }
  },

  getLayout(w, h) {
    const barWidth = 0.65;
    const cell = Math.min(
      w * 0.88 / (this.rows + barWidth * 2),
      h * 0.65 / this.lanes
    );
    const boardWidth = cell * (this.rows + barWidth * 2);
    const boardHeight = cell * this.lanes;
    return {
      scale: Math.max(0.35, Math.min(w / 1280, h / 800)),
      cell,
      cellHeight: cell,
      startWidth: cell * barWidth,
      finishWidth: cell * barWidth,
      left: (w - boardWidth) / 2,
      top: h * 0.205,
      boardWidth,
      boardHeight
    };
  },

  getTile(step, lane, layout) {
    return {
      x: layout.left + layout.startWidth + step * layout.cell,
      y: layout.top + lane * layout.cellHeight,
      width: layout.cell,
      height: layout.cellHeight
    };
  },

  getCell(point, w, h, layout) {
    if (!point) return null;
    const x = point.x * w;
    const y = point.y * h;
    const localX = x - layout.left;
    const localY = y - layout.top;
    if (
      localX < 0 ||
      localY < 0 ||
      localY >= layout.boardHeight ||
      localX >= layout.boardWidth
    ) {
      return null;
    }
    const lane = Math.floor(localY / layout.cellHeight);
    if (localX < layout.startWidth) return { step: -1, lane, x, y };
    const tileAreaWidth = this.rows * layout.cell;
    if (localX >= layout.startWidth + tileAreaWidth) {
      return { step: this.rows, lane, x, y, goal: true };
    }
    const step = Math.floor((localX - layout.startWidth) / layout.cell);
    if (step < 0 || step >= this.rows) return null;
    return { step, lane, x, y };
  },

  selectPosition(inputs, w, h, layout) {
    if (!Array.isArray(inputs) || inputs.length === 0) return null;

    const mergeRadius = Math.max(12, layout.cell * 0.48);
    const maxPoints = 320;
    const stride = Math.max(1, Math.ceil(inputs.length / maxPoints));
    const points = [];
    for (let i = 0; i < inputs.length; i += stride) {
      const point = inputs[i];
      if (
        point &&
        Number.isFinite(point.x) &&
        Number.isFinite(point.y) &&
        point.x >= 0 &&
        point.x <= 1 &&
        point.y >= 0 &&
        point.y <= 1
      ) {
        const x = point.x * w;
        const y = point.y * h;
        if (this.getCell(point, w, h, layout)) points.push({ x, y });
      }
    }
    const last = inputs[inputs.length - 1];
    if (
      last &&
      Number.isFinite(last.x) &&
      Number.isFinite(last.y) &&
      last.x >= 0 &&
      last.x <= 1 &&
      last.y >= 0 &&
      last.y <= 1 &&
      !points.some((point) => point.x === last.x * w && point.y === last.y * h) &&
      this.getCell(last, w, h, layout)
    ) {
      points.push({ x: last.x * w, y: last.y * h });
    }
    if (points.length === 0) return null;

    const parent = points.map((_, index) => index);
    const find = (index) => {
      while (parent[index] !== index) {
        parent[index] = parent[parent[index]];
        index = parent[index];
      }
      return index;
    };
    const join = (a, b) => {
      const rootA = find(a);
      const rootB = find(b);
      if (rootA !== rootB) parent[rootB] = rootA;
    };
    const buckets = new Map();
    const bucketSize = mergeRadius;
    const radiusSquared = mergeRadius * mergeRadius;

    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      const bx = Math.floor(point.x / bucketSize);
      const by = Math.floor(point.y / bucketSize);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nearby = buckets.get(`${bx + dx},${by + dy}`) || [];
          for (const otherIndex of nearby) {
            const other = points[otherIndex];
            const deltaX = point.x - other.x;
            const deltaY = point.y - other.y;
            if (deltaX * deltaX + deltaY * deltaY <= radiusSquared) {
              join(i, otherIndex);
            }
          }
        }
      }
      const key = `${bx},${by}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(i);
    }

    const clusters = new Map();
    for (let i = 0; i < points.length; i += 1) {
      const root = find(i);
      const cluster = clusters.get(root) || { x: 0, y: 0, count: 0 };
      cluster.x += points[i].x;
      cluster.y += points[i].y;
      cluster.count += 1;
      clusters.set(root, cluster);
    }
    const candidates = [...clusters.values()].map((cluster) => ({
      x: cluster.x / cluster.count,
      y: cluster.y / cluster.count
    }));
    const reference = this.lastPosition
      ? [this.lastPosition.x * w, this.lastPosition.y * h]
      : [layout.left + layout.startWidth / 2, layout.top + layout.boardHeight / 2];
    let nearest = candidates[0];
    let nearestDistance = Infinity;
    for (const candidate of candidates) {
      const distance = Math.hypot(candidate.x - reference[0], candidate.y - reference[1]);
      if (distance < nearestDistance) {
        nearest = candidate;
        nearestDistance = distance;
      }
    }
    this.lastPosition = { x: nearest.x / w, y: nearest.y / h };
    return this.lastPosition;
  },

  update(ctx, w, h, inputs, addScore, level = 1, endGame) {
    const now = performance.now() / 1000;
    const dt = this.lastUpdate
      ? Math.min(0.05, Math.max(1 / 240, now - this.lastUpdate))
      : 1 / 60;
    this.lastUpdate = now;
    this.elapsed += dt;
    this.stateTime += dt;
    this.currentLevel = Math.max(1, Math.floor(level) || 1);

    const layout = this.getLayout(w, h);
    this.updateParticles(dt, layout.scale);
    this.updateEmbers(dt);
    this.shake = Math.max(0, this.shake - dt * 48);
    this.rippleTimer = Math.max(0, this.rippleTimer - dt);

    if (this.state === "intro" && this.stateTime >= 1.4) {
      this.setState("preview");
    } else if (this.state === "preview" && this.stateTime >= this.previewDuration) {
      this.position = null;
      this.lastPosition = null;
      this.dwell = 0;
      this.dwellCell = null;
      this.setState("play");
    } else if (this.state === "play") {
      this.position = this.selectPosition(inputs, w, h, layout);
      this.updateCursorRipple(this.position, w, h, layout);
      this.updateStep(this.position, w, h, layout, dt, addScore);
      if (this.state === "play" && this.stateTime >= this.crossDuration) {
        this.fail(true);
      }
    } else if (this.state === "goal") {
      this.position = this.selectPosition(inputs, w, h, layout);
      this.updateCursorRipple(this.position, w, h, layout);
      this.updateStep(this.position, w, h, layout, dt, addScore);
      if (this.state === "goal" && this.stateTime >= this.goalDuration) {
        this.fail(true, this.path[this.path.length - 1]);
      }
    } else if (this.state === "lava" && this.stateTime >= 1.8) {
      this.finishTurn(true);
    } else if (this.state === "win" && this.stateTime >= 1.8) {
      this.finishTurn(false);
    } else if (this.state === "results" && this.stateTime >= 1.5 && !this.endNotified) {
      this.endNotified = true;
      if (typeof endGame === "function") endGame();
    }

    this.drawBackground(ctx, w, h, layout);
    ctx.save();
    if (this.shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake * layout.scale,
        (Math.random() - 0.5) * this.shake * layout.scale
      );
    }
    this.drawBoard(ctx, w, h, layout);
    this.drawParticlesOnCanvas(ctx, layout.scale);
    this.drawAvatar(ctx, w, h, layout);
    this.drawHud(ctx, w, h, layout);
    this.drawOverlay(ctx, w, h, layout);
    ctx.restore();
  },

  updateStep(position, w, h, layout, dt, addScore) {
    const cell = this.getCell(position, w, h, layout);
    const target = this.path[this.nextStep];
    const reachingGoal = !target;
    if (!cell) {
      this.dwell = 0;
      this.dwellCell = null;
      return;
    }

    if (
      reachingGoal
        ? !cell.goal
        : cell.step !== target.step || cell.lane !== target.lane
    ) {
      if (cell.step >= 0 && cell.step < this.rows) {
        const wrongKey = `wrong:${cell.step}:${cell.lane}`;
        if (!this.dwellCell || this.dwellCell.key !== wrongKey) {
          this.dwellCell = { key: wrongKey };
          this.dwell = 0;
        } else {
          this.dwell += dt;
        }
        if (this.dwell >= LAVA_BRIDGE_DWELL) {
          this.fail(false, cell);
        }
      } else {
        this.dwell = 0;
        this.dwellCell = null;
      }
      return;
    }

    const cellKey = reachingGoal ? "goal" : `${cell.step}:${cell.lane}`;
    if (!this.dwellCell || this.dwellCell.key !== cellKey) {
      this.dwellCell = { key: cellKey };
      this.dwell = 0;
    } else {
      this.dwell += dt;
    }

    if (this.dwell >= LAVA_BRIDGE_DWELL) {
      if (reachingGoal) {
        const completionBonus = this.currentLevel === 1
          ? Math.max(10, 100 - this.path.length * 10)
          : 30;
        this.scoreForCurrentPlayer(completionBonus, addScore);
        if (window.SFX && typeof window.SFX.levelUp === "function") window.SFX.levelUp();
        this.setState("win");
      } else {
        this.commitStep(target.step, target.lane, addScore);
      }
    }
  },

  scoreForCurrentPlayer(points, addScore) {
    if (typeof addScore !== "function") return;
    const hitX = this.players.length > 1 && this.currentPlayer === 1 ? 0.75 : 0.25;
    addScore(points, hitX);
  },

  commitStep(step, lane, addScore) {
    this.cleared.push({ step, lane });
    this.nextStep += 1;
    this.dwell = 0;
    this.dwellCell = null;
    this.scoreForCurrentPlayer(10, addScore);

    const tile = this.lastLayout ? this.getTile(step, lane, this.lastLayout) : null;
    if (tile) {
      this.spawnBurst(tile.x + tile.width / 2, tile.y + tile.height / 2, "#ffd65a", 16);
      this.pops.push({
        x: tile.x + tile.width / 2,
        y: tile.y + tile.height / 2,
        age: 0,
        type: "correct"
      });
    }
    if (window.SFX && typeof window.SFX.pop === "function") window.SFX.pop();

    if (this.nextStep >= this.path.length) this.setState("goal");
  },

  fail(timedOut, cell = null) {
    this.timedOut = timedOut;
    const target = this.path[Math.min(this.nextStep, this.path.length - 1)];
    this.wrongCell = cell && !cell.goal
      ? { step: cell.step, lane: cell.lane }
      : { step: target.step, lane: target.lane };
    if (window.SFX && typeof window.SFX.laserHit === "function") window.SFX.laserHit();
    this.position = this.position || this.lastPosition;
    this.shake = 15;
    const tile = this.lastLayout && this.getTile(this.wrongCell.step, this.wrongCell.lane, this.lastLayout);
    if (tile) {
      const x = tile.x + tile.width / 2;
      const y = tile.y + tile.height / 2;
      this.spawnBurst(x, y, "#ff6b27", 22);
      this.spawnSmoke(x, y, 10);
      this.pops.push({ x, y, age: 0, type: "splash" });
    }
    this.setState("lava");
  },

  finishTurn(failed) {
    const player = this.players[this.currentPlayer];
    if (failed) {
      player.lives = Math.max(0, player.lives - 1);
      player.alive = player.lives > 0;
    }

    if (!this.players.some((entry) => entry.alive)) {
      this.setState("results");
      return;
    }
    this.startTurn();
  },

  updateCursorRipple(point, w, h, layout) {
    if (!point) return;
    const position = { x: point.x * w, y: point.y * h };
    const moved = !this.lastRipplePosition ||
      Math.hypot(
        position.x - this.lastRipplePosition.x,
        position.y - this.lastRipplePosition.y
      ) > layout.cell * 0.32;
    if (moved && this.rippleTimer <= 0) {
      const player = this.players[this.currentPlayer];
      this.cursorRipples.push({ ...position, age: 0, color: player.color });
      this.lastRipplePosition = position;
      this.rippleTimer = 0.12;
    }
  },

  spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 75 + Math.random() * 210;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 70,
        age: 0,
        life: 0.55 + Math.random() * 0.65,
        color,
        size: 2 + Math.random() * 4
      });
    }
  },

  spawnSmoke(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 12,
        vx: (Math.random() - 0.5) * 28,
        vy: -24 - Math.random() * 55,
        age: 0,
        life: 0.65 + Math.random() * 0.7,
        color: Math.random() < 0.55 ? "#6f4940" : "#c25b32",
        size: 5 + Math.random() * 8
      });
    }
  },

  updateParticles(dt, scale) {
    for (const particle of this.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt * scale;
      particle.y += particle.vy * dt * scale;
      particle.vy += 260 * scale * dt;
    }
    this.particles = this.particles.filter((particle) => particle.age < particle.life);
    for (const pop of this.pops) pop.age += dt;
    this.pops = this.pops.filter((pop) => pop.age < 0.8);
    for (const ripple of this.cursorRipples) ripple.age += dt;
    this.cursorRipples = this.cursorRipples.filter((ripple) => ripple.age < 0.7);
  },

  updateEmbers(dt) {
    for (const ember of this.embers) {
      ember.y -= ember.speed * dt;
      ember.x += Math.sin(this.elapsed * 1.3 + ember.phase) * 0.0002;
      if (ember.y < -0.02) {
        ember.y = 1.02;
        ember.x = Math.random();
      }
    }
  },

  drawBackground(ctx, w, h, layout) {
    this.lastLayout = layout;
    ctx.save();
    const background = ctx.createLinearGradient(0, 0, 0, h);
    background.addColorStop(0, "#10090d");
    background.addColorStop(0.55, "#260a0b");
    background.addColorStop(1, "#080307");
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);

    const waveBoost = this.currentLevel >= 3 ? 1.7 : 1;
    const waveSpeed = this.currentLevel >= 3 ? 1.6 : 1;
    const lavaY = h * 0.76;
    const lava = ctx.createLinearGradient(0, lavaY, 0, h);
    lava.addColorStop(0, "rgba(110, 22, 7, 0.16)");
    lava.addColorStop(0.45, "rgba(236, 67, 10, 0.7)");
    lava.addColorStop(1, "rgba(255, 171, 37, 0.94)");
    ctx.fillStyle = lava;
    ctx.beginPath();
    ctx.moveTo(0, lavaY);
    for (let x = 0; x <= w + 40; x += 40) {
      const y = lavaY +
        Math.sin(x * 0.012 + this.elapsed * 1.8 * waveSpeed) *
        h * 0.018 * waveBoost;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.rect(layout.left, layout.top, layout.boardWidth, layout.boardHeight);
    ctx.clip();
    const magmaBed = ctx.createLinearGradient(0, layout.top, 0, layout.top + layout.boardHeight);
    magmaBed.addColorStop(0, "rgba(70, 14, 10, 0.92)");
    magmaBed.addColorStop(0.55, "rgba(142, 34, 12, 0.88)");
    magmaBed.addColorStop(1, "rgba(242, 92, 22, 0.94)");
    ctx.fillStyle = magmaBed;
    ctx.fillRect(layout.left, layout.top, layout.boardWidth, layout.boardHeight);
    for (let i = 0; i < 12; i += 1) {
      const offset = (
        this.elapsed * (28 + i * 3) * waveSpeed +
        i * layout.boardWidth * 0.19
      ) % (layout.boardWidth + 100) - 50;
      const y = layout.top + ((i * 0.173 + this.elapsed * 0.025 * waveSpeed) % 1) *
        layout.boardHeight;
      const alpha = 0.14 + 0.12 * Math.sin(this.elapsed * 2 + i);
      ctx.strokeStyle = `rgba(255, ${Math.round(93 + i * 7)}, 30, ${alpha})`;
      ctx.lineWidth = Math.max(1, layout.scale * (1.5 + (i % 3)));
      ctx.beginPath();
      ctx.moveTo(layout.left + offset - 54, y);
      ctx.quadraticCurveTo(
        layout.left + offset,
        y - Math.sin(this.elapsed + i) * 7 * waveBoost * layout.scale,
        layout.left + offset + 54,
        y + Math.cos(this.elapsed * 0.8 + i) * 5 * layout.scale
      );
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(255, 176, 67, 0.5)";
    ctx.lineWidth = Math.max(1, layout.scale * 3);
    for (let i = 0; i < 4; i += 1) {
      const y = lavaY + h * (0.055 + i * 0.045);
      const offset = (this.elapsed * (35 + i * 10) + i * w * 0.28) % (w + 120) - 60;
      ctx.beginPath();
      ctx.moveTo(offset - 40, y);
      ctx.quadraticCurveTo(offset, y - 9 * layout.scale, offset + 40, y);
      ctx.quadraticCurveTo(offset + 80, y + 9 * layout.scale, offset + 120, y);
      ctx.stroke();
    }
    ctx.restore();

    for (const ember of this.embers) {
      const alpha = 0.35 + 0.55 * Math.abs(Math.sin(this.elapsed * 2 + ember.phase));
      ctx.fillStyle = `rgba(255, ${Math.round(115 + ember.phase * 15)}, 47, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ember.x * w, ember.y * h, ember.size * layout.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  drawRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  },

  drawSlab(ctx, tile, fill, rim, scale, glow = false) {
    const gap = Math.max(3, tile.width * 0.045);
    const x = tile.x + gap;
    const y = tile.y + gap;
    const width = tile.width - gap * 2;
    const height = tile.height - gap * 2;
    const radius = Math.min(width, height) * 0.1;

    ctx.save();
    if (glow) {
      ctx.shadowColor = rim;
      ctx.shadowBlur = 22 * scale;
    }
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.shadowColor = "rgba(255, 80, 24, 0.78)";
    ctx.shadowBlur = 10 * scale;
    ctx.shadowOffsetY = 4 * scale;
    this.drawRoundedRect(ctx, x, y + gap * 0.6, width, height, radius);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const gradient = ctx.createLinearGradient(x, y, x, y + height);
    gradient.addColorStop(0, fill[0]);
    gradient.addColorStop(1, fill[1]);
    ctx.fillStyle = gradient;
    this.drawRoundedRect(ctx, x, y, width, height, radius);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    this.drawRoundedRect(ctx, x + 3, y + 3, width - 6, height * 0.46, radius);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.13)";
    ctx.lineWidth = Math.max(1, scale);
    ctx.beginPath();
    ctx.moveTo(x + radius, y + 1);
    ctx.lineTo(x + width - radius, y + 1);
    ctx.stroke();
    const textureSeed = Math.abs(Math.sin(x * 0.017 + y * 0.031));
    ctx.strokeStyle = "rgba(0,0,0,0.2)";
    ctx.lineWidth = Math.max(0.8, scale);
    ctx.beginPath();
    ctx.moveTo(x + width * (0.18 + textureSeed * 0.2), y + height * 0.34);
    ctx.lineTo(x + width * (0.4 + textureSeed * 0.12), y + height * 0.48);
    ctx.lineTo(x + width * (0.34 + textureSeed * 0.18), y + height * 0.64);
    ctx.moveTo(x + width * 0.68, y + height * 0.62);
    ctx.lineTo(x + width * 0.57, y + height * 0.75);
    ctx.stroke();
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1.5, gap * 0.55);
    this.drawRoundedRect(ctx, x, y, width, height, radius);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 107, 35, 0.56)";
    ctx.lineWidth = Math.max(1, gap * 0.3);
    ctx.shadowColor = "#ff541a";
    ctx.shadowBlur = 9 * scale;
    ctx.beginPath();
    ctx.moveTo(x + radius, y + height - 1);
    ctx.lineTo(x + width - radius, y + height - 1);
    ctx.stroke();
    ctx.restore();
  },

  getRevealedRows() {
    if (this.currentLevel < 4) return this.rows;
    return Math.min(
      this.rows,
      Math.floor(Math.min(1, this.stateTime / (this.previewDuration * 0.8)) * this.rows) + 1
    );
  },

  drawBoard(ctx, w, h, layout) {
    const mutedFill = ["#29252f", "#17141c"];
    const mutedRim = "#66505a";
    const pathCenters = [];

    ctx.save();
    const strip = {
      x: layout.left,
      y: layout.top,
      width: layout.startWidth,
      height: layout.boardHeight
    };
    this.drawSlab(ctx, strip, ["#2ed276", "#125c3b"], "#a8ffd0", layout.scale, true);
    window.FLOOR_GAMES_UI.drawDisplayText(
      ctx,
      "START",
      strip.x + strip.width / 2,
      strip.y + strip.height / 2,
      Math.max(10, layout.cell * 0.16),
      "#effff5"
    );

    const finishStrip = {
      x: layout.left + layout.startWidth + this.rows * layout.cell,
      y: layout.top,
      width: layout.finishWidth,
      height: layout.boardHeight
    };
    this.drawSlab(
      ctx,
      finishStrip,
      ["#4ade80", "#12663a"],
      "#c8ffd7",
      layout.scale,
      true
    );
    window.FLOOR_GAMES_UI.drawDisplayText(
      ctx,
      "FINISH",
      finishStrip.x + finishStrip.width / 2,
      finishStrip.y + finishStrip.height / 2,
      Math.max(10, layout.cell * 0.14),
      "#effff5"
    );

    const revealRows = this.state === "preview" ? this.getRevealedRows() : 0;
    for (let step = 0; step < this.rows; step += 1) {
      for (let lane = 0; lane < this.lanes; lane += 1) {
        const tile = this.getTile(step, lane, layout);
        let fill = mutedFill;
        let rim = mutedRim;
        let glowing = false;

        if (
          this.decoyCell &&
          this.decoyCell.step === step &&
          this.decoyCell.lane === lane &&
          this.state !== "lava"
        ) {
          const crack = 0.5 + 0.5 * Math.sin(this.elapsed * 4 + step);
          fill = [
            `rgb(${Math.round(75 + crack * 35)}, 39, 32)`,
            "#32170f"
          ];
          rim = "#b96c3a";
        }

        const cleared = this.cleared.some(
          (entry) => entry.step === step && entry.lane === lane
        );
        if (cleared) {
          fill = ["#2ed276", "#125c3b"];
          rim = "#b4ffd2";
          glowing = true;
        }
        const previewStep = this.path[step];
        if (
          this.state === "preview" &&
          step < revealRows &&
          previewStep &&
          previewStep.lane === lane
        ) {
          fill = ["#ffe58a", "#b96b16"];
          rim = "#fff4bd";
          glowing = true;
          pathCenters.push([tile.x + tile.width / 2, tile.y + tile.height / 2, step + 1]);
        }
        if (this.state === "play" && step === this.nextStep) {
          fill = ["#44313a", "#21161d"];
          rim = `rgb(${Math.round(183 + 60 * Math.sin(this.elapsed * 5))}, 131, 48)`;
        }
        if (
          this.state === "lava" &&
          this.stateTime > 0.55 &&
          previewStep &&
          previewStep.lane === lane
        ) {
          fill = ["#ee7a25", "#7d210d"];
          rim = "#ffd06a";
        }
        if (this.state === "win") {
          fill = ["#4ade80", "#12663a"];
          rim = "#c8ffd7";
        }
        if (
          this.state === "lava" &&
          this.wrongCell &&
          this.wrongCell.step === step &&
          this.wrongCell.lane === lane
        ) {
          fill = ["#ff795e", "#8c171a"];
          rim = "#ffd3a1";
          glowing = true;
        }

        let renderTile = tile;
        if (
          this.state === "lava" &&
          this.wrongCell &&
          this.wrongCell.step === step &&
          this.wrongCell.lane === lane
        ) {
          const progress = Math.min(1, this.stateTime / 0.75);
          const scale = 1 - progress * 0.82;
          renderTile = {
            x: tile.x + tile.width * (1 - scale) / 2,
            y: tile.y + tile.height * (1 - scale) / 2,
            width: tile.width * scale,
            height: tile.height * scale
          };
        }
        this.drawSlab(ctx, renderTile, fill, rim, layout.scale, glowing);
        if (
          this.state === "play" &&
          this.position &&
          step === this.nextStep &&
          Math.floor((this.position.y * h - layout.top) / layout.cellHeight) === lane &&
          this.dwell > 0
        ) {
          const progress = Math.min(1, this.dwell / LAVA_BRIDGE_DWELL);
          ctx.fillStyle = `rgba(255, 239, 190, ${0.48 * progress})`;
          this.drawRoundedRect(
            ctx,
            tile.x + tile.width * 0.18,
            tile.y + tile.height * 0.18,
            tile.width * 0.64,
            tile.height * 0.64,
            tile.width * 0.08
          );
          ctx.fill();
        }
      }
    }

    if (pathCenters.length > 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 210, 91, 0.88)";
      ctx.lineWidth = Math.max(2, layout.cell * 0.035);
      ctx.shadowColor = "#ffb52e";
      ctx.shadowBlur = 12 * layout.scale;
      ctx.beginPath();
      pathCenters.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
      for (const [x, y, number] of pathCenters) {
        ctx.fillStyle = "#fff8d8";
        ctx.font = `900 ${layout.cell * 0.32}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(number, x, y);
      }
    }

    if (this.state === "play" && this.nextStep < this.rows) {
      const first = this.getTile(this.nextStep, 0, layout);
      const last = this.getTile(this.nextStep, this.lanes - 1, layout);
      const pulse = 0.65 + 0.35 * Math.sin(this.elapsed * 6);
      ctx.strokeStyle = `rgba(255, 199, 75, ${pulse})`;
      ctx.lineWidth = Math.max(2, layout.scale * 4);
      ctx.setLineDash([8 * layout.scale, 6 * layout.scale]);
      this.drawRoundedRect(
        ctx,
        first.x + 2,
        first.y + 2,
        first.width - 4,
        last.y + last.height - first.y - 4,
        layout.cell * 0.08
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  },

  drawBackgroundAvatar(ctx, point, w, h, layout) {
    if (!point) return;
    const x = point.x * w;
    const y = point.y * h;
    const radius = layout.cell * 0.13;
    const color = this.players[this.currentPlayer].color;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18 * layout.scale;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.beginPath();
    ctx.arc(x - radius * 0.28, y - radius * 0.3, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawParticlesOnCanvas(ctx, scale) {
    ctx.save();
    for (const ripple of this.cursorRipples) {
      const progress = ripple.age / 0.7;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = ripple.color;
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.arc(ripple.x, ripple.y, 8 * scale + progress * 34 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const particle of this.particles) {
      const alpha = Math.max(0, 1 - particle.age / particle.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (0.45 + alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const pop of this.pops) {
      const progress = pop.age / 0.8;
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = pop.type === "splash" ? "#ff7a32" : "#b4ffd2";
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, 12 * scale + progress * 50 * scale, 0, Math.PI * 2);
      ctx.stroke();
      if (pop.type === "splash") continue;
      window.FLOOR_GAMES_UI.drawDisplayText(
        ctx,
        "+10",
        pop.x,
        pop.y - progress * 42 * scale,
        24 * scale,
        "#fff1bd",
        true
      );
    }
    ctx.restore();
  },

  drawHud(ctx, w, h, layout) {
    const player = this.players[this.currentPlayer] || { name: "", color: "#38bdf8", lives: 0 };
    const label = this.state === "intro"
      ? "GET READY"
      : this.state === "preview"
        ? "MEMORIZE THE ROUTE"
        : this.state === "play"
          ? `STEP ${Math.min(this.nextStep + 1, this.rows)} OF ${this.rows}`
        : this.state === "goal"
          ? "REACH FINISH"
          : this.state === "win"
            ? "BRIDGE CROSSED"
            : this.state === "lava"
              ? "WRONG SLAB"
              : this.state === "results"
                ? "GAME OVER"
                : "";
    const scale = layout.scale;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    window.FLOOR_GAMES_UI.drawDisplayText(
      ctx,
      label,
      w / 2,
      h * 0.155,
      Math.max(12, h * 0.034),
      "#ffeed6",
      true
    );

    ctx.textAlign = "left";
    ctx.fillStyle = player.color;
    ctx.font = `700 ${Math.max(10, h * 0.024)}px system-ui, sans-serif`;
    ctx.fillText(player.name, layout.left, h * 0.12);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ff7c42";
    ctx.fillText("♥".repeat(player.lives), w - layout.left, h * 0.12);

    if (this.state === "play") {
      const fraction = Math.max(0, 1 - this.stateTime / this.crossDuration);
      const barX = layout.left;
      const barY = h * 0.18;
      const barWidth = layout.boardWidth;
      const barHeight = Math.max(3, 5 * scale);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(barX, barY, barWidth, barHeight);
      ctx.fillStyle = fraction < 0.25 ? "#ff5042" : "#ffd65a";
      ctx.fillRect(barX, barY, barWidth * fraction, barHeight);
    } else if (this.state === "preview") {
      const countdown = `${Math.max(0, Math.ceil(this.previewDuration - this.stateTime))}`;
      ctx.fillStyle = "#ffd65a";
      ctx.font = `900 ${Math.max(18, h * 0.052)}px system-ui, sans-serif`;
      ctx.fillText(
        countdown,
        w / 2,
        h * 0.072
      );
      ctx.textAlign = "center";
      ctx.fillText(
        countdown,
        w / 2,
        h * 0.958
      );
    }
    ctx.restore();
  },

  drawOverlay(ctx, w, h, layout) {
    const cx = w / 2;
    const cy = layout.top + layout.boardHeight / 2;
    const panelWidth = layout.boardWidth * 0.76;
    const panelHeight = h * 0.22;

    if (this.state === "intro") {
      ctx.save();
      ctx.fillStyle = "rgba(10, 4, 8, 0.7)";
      ctx.fillRect(layout.left, layout.top, layout.boardWidth, layout.boardHeight);
      this.drawRoundedRect(
        ctx,
        cx - panelWidth / 2,
        cy - panelHeight / 2,
        panelWidth,
        panelHeight,
        18 * layout.scale
      );
      ctx.fillStyle = "rgba(26, 13, 18, 0.94)";
      ctx.fill();
      ctx.strokeStyle = "#ffb347";
      ctx.lineWidth = Math.max(2, 3 * layout.scale);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      window.FLOOR_GAMES_UI.drawDisplayText(
        ctx,
        `LEVEL ${this.currentLevel}`,
        cx,
        cy - panelHeight * 0.2,
        Math.max(16, h * 0.055),
        "#ffd65a",
        true
      );
      ctx.fillStyle = "#ffeed6";
      ctx.font = `700 ${Math.max(11, h * 0.027)}px system-ui, sans-serif`;
      ctx.fillText("Memorize the gold route", cx, cy + panelHeight * 0.13);
      ctx.fillText("Then stand on each slab to cross", cx, cy + panelHeight * 0.34);
      ctx.restore();
    } else if (this.state === "win" || this.state === "lava" || this.state === "results") {
      const alpha = this.state === "results" ? 0.85 : Math.min(0.84, 0.4 + this.stateTime * 0.3);
      ctx.save();
      ctx.fillStyle = this.state === "win"
        ? `rgba(8, 48, 25, ${alpha})`
        : `rgba(40, 5, 6, ${alpha})`;
      ctx.fillRect(layout.left, cy - panelHeight / 2, layout.boardWidth, panelHeight);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const heading = this.state === "win"
        ? "SAFE!"
        : this.state === "results"
          ? "OUT OF LIVES"
          : this.timedOut
            ? "TIME'S UP"
            : "LAVA!";
      window.FLOOR_GAMES_UI.drawDisplayText(
        ctx,
        heading,
        cx,
        cy - panelHeight * 0.12,
        Math.max(20, h * 0.07),
        this.state === "win" ? "#c8ffd7" : "#ffeed6",
        true
      );
      ctx.fillStyle = "#ffd49b";
      ctx.font = `700 ${Math.max(11, h * 0.027)}px system-ui, sans-serif`;
      ctx.fillText(
        this.state === "win"
          ? "Bridge crossed!"
          : this.state === "results"
            ? "The bridge claimed all lives"
            : this.timedOut
              ? "Cross faster next time"
              : "That slab was unsafe",
        cx,
        cy + panelHeight * 0.28
      );
      ctx.restore();
    }
  },

  drawAvatar(ctx, w, h, layout) {
    this.drawBackgroundAvatar(ctx, this.position, w, h, layout);
  }
};
