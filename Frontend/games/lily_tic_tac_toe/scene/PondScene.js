import {
  DirectionalLight, HemisphereLight, MathUtils, NoToneMapping, PCFShadowMap, PerspectiveCamera,
  Scene, Vector2, WebGLRenderer,
} from 'three';
import { config } from '../config.js';
import { announcement } from '../game/announcement.js';
import { DwellTracker } from '../input/DwellTracker.js';
import { Dragonfly } from './actors/Dragonfly.js';
import { Footlights } from './actors/Footlights.js';
import { homeIcon } from './actors/homeIcon.js';
import { KoiShoal } from './actors/Koi.js';
import { LilyPad } from './actors/LilyPad.js';
import { PetalBurst } from './actors/PetalBurst.js';
import { WaterText } from './actors/WaterText.js';
import { makeLayout } from './layout.js';
import { palette } from './palette.js';
import { RippleSim } from './RippleSim.js';
import { MAX_SHADOWS, Water } from './Water.js';

const FOV = 20;
const MARKS = ['X', 'O'];
// How far a bud opens while someone is still standing on the pad
const BUD = 0.46;

/**
 * Draws the pond and reports chosen pads. It holds no game rules: React sends
 * the state in through setGame / setFlight.
 */
export class PondScene {
  constructor(host, field, { choose, idle }) {
    this.host = host;
    this.field = field;
    this.choose = choose;
    this.idle = idle;
    this.time = 0;
    this.last = performance.now();
    this.trail = new Map();
    this.slow = { frames: 0, ms: 0 };

    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.pixelRatio = Math.min(window.devicePixelRatio, config.maxPixelRatio);
    host.appendChild(this.renderer.domElement);

    this.camera = new PerspectiveCamera(FOV, 1, 1, 60);
    this.scene = new Scene();
    this.sun = new DirectionalLight('#fff3d6', 3.1);
    this.sun.position.set(-7, 9, 15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1536);
    this.sun.shadow.radius = 3;
    this.sun.shadow.intensity = 0.62;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(new HemisphereLight('#f2fff6', '#2f7f6a', 1.55), this.sun);

    this.shared = {
      uRipple: { value: null },
      uTexel: { value: new Vector2() },
      uSize: { value: new Vector2() },
      uTime: { value: 0 },
    };
    const aspect = host.clientWidth / host.clientHeight || 16 / 9;
    this.layout = makeLayout(aspect);
    this.ripples = new RippleSim(this.renderer, aspect);
    this.water = new Water(this.renderer, this.shared);
    this.scene.add(this.water.surface);
    this.koi = new KoiShoal(this.water.fish);

    this.buildPads();
    this.buildText();
    this.dragonfly = new Dragonfly();
    this.burst = new PetalBurst(this.scene);
    this.feet = new Footlights(this.scene);
    this.scene.add(this.dragonfly.group);

    this.dwell = new DwellTracker(config);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.frame = this.frame.bind(this);
    this.raf = requestAnimationFrame(this.frame);
  }

  buildPads() {
    const { cells, menu, score, home } = this.layout;
    this.cells = cells.map((box) => new LilyPad(box));
    this.menu = {
      friends: new LilyPad(menu.friends),
      computer: new LilyPad(menu.computer),
    };
    const seat = (pad, mark, x, y, scale) => {
      pad.setBloom(mark, 1);
      const { group } = pad.flower(mark);
      group.position.set(x, y, 0.05);
      group.scale.setScalar(scale);
    };
    seat(this.menu.friends, 'X', -0.4, 0.2, 0.5);
    seat(this.menu.friends, 'O', 0.42, -0.24, 0.5);
    seat(this.menu.computer, 'X', -0.42, -0.24, 0.5);

    this.scorePads = { X: new LilyPad(score.X.pad), O: new LilyPad(score.O.pad) };
    MARKS.forEach((mark) => this.scorePads[mark].setColor(palette[mark].glow));
    this.home = new LilyPad(home);
    this.home.group.add(homeIcon());

    this.pads = [...this.cells, ...Object.values(this.menu), ...Object.values(this.scorePads), this.home];
    this.pads.forEach((pad) => this.scene.add(pad.group));
  }

  buildText() {
    const { text } = config;
    const make = (value, options) => {
      const label = new WaterText(this.shared, options);
      if (value) label.set(value);
      this.scene.add(label.mesh);
      return label;
    };
    this.text = {
      title: make(text.title),
      friends: make(text.friends, { font: 'Shrikhand' }),
      computer: make(text.computer, { font: 'Shrikhand' }),
      scoreX: make('0', { font: 'Shrikhand' }),
      scoreO: make('0', { font: 'Shrikhand' }),
      announce: make(''),
    };
  }

  applyLayout() {
    const { layout } = this;
    const { text } = this;
    const move = (pad, box) => Object.assign(pad.goal, box);
    this.cells.forEach((pad, i) => move(pad, layout.cells[i]));
    for (const key in this.menu) move(this.menu[key], layout.menu[key]);
    for (const mark of MARKS) move(this.scorePads[mark], layout.score[mark].pad);
    move(this.home, layout.home);
    text.title.place(layout.title);
    text.friends.place(layout.menuLabels.friends);
    text.computer.place(layout.menuLabels.computer);
    text.scoreX.place(layout.score.X.number);
    text.scoreO.place(layout.score.O.number);
    text.announce.place(layout.announce);
  }

  setGame(game) {
    const before = this.game;
    this.game = game;
    const { screen, board, turn, mode, round, line, winner } = game;
    const entry = screen === 'entry';
    const newRound = before?.round !== round;
    clearTimeout(this.finale);
    clearInterval(this.flightTimer);

    // Entry
    this.menu.friends.show(entry, entry ? 0.25 : 0);
    this.menu.computer.show(entry, entry ? 0.4 : 0);
    for (const key of ['title', 'friends', 'computer']) this.text[key].show(entry);

    // Board
    if (newRound) this.applyLayout();
    this.cells.forEach((pad, i) => {
      if (screen !== 'result') pad.show(!entry, newRound && !entry ? 0.25 + ((i % 3) + Math.floor(i / 3)) * 0.09 : 0);
      for (const mark of MARKS) pad.setBloom(mark, board[i] === mark ? 1 : 0);
      if (board[i]) pad.setColor(palette[board[i]].glow);
      else pad.setColor(palette[turn].glow);
      pad.glowGoal = 0;
      if (board[i] && before && !before.board[i]) {
        const { x, y, r } = this.layout.cells[i];
        this.ripples.drop(x, y, r * 1.5, 0.3);
      }
    });

    // Sides: whose turn it is shows as the bigger, glowing flower
    for (const mark of MARKS) {
      const pad = this.scorePads[mark];
      const active = screen === 'play' ? turn === mark : !winner || winner === mark;
      pad.show(!entry, 0.5);
      pad.setBloom(mark, 1);
      pad.goal.r = this.layout.score[mark].pad.r * (active ? 1 : 0.76);
      pad.glowGoal = !entry && active ? 1 : 0;
      const label = this.text[`score${mark}`];
      label.show(!entry);
      const value = String(game.scores[mark]);
      if (label.text !== value) label.set(value);
    }
    this.home.show(screen === 'play', 0.7);
    this.text.announce.show(false);

    if (screen === 'result') this.playFinale(game, line, winner);
    if (screen === 'entry') this.parkDragonfly();
    else if (mode === 'computer') this.parkDragonfly();
    else this.dragonfly.flyTo(this.layout.W * 0.3, 9, { size: 1 });

    this.setTargets(newRound);
  }

  playFinale(game, line, winner) {
    const label = this.text.announce;
    if (line) line.forEach((i) => (this.cells[i].glowGoal = 1));
    // Let everyone see the line on the board before it regroups
    this.finale = setTimeout(() => {
      label.set(announcement(game));
      label.place(winner ? this.layout.announce : this.layout.announceDraw);
      label.show(true);
      label.pop = 0;
      this.cells.forEach((pad, i) => {
        const spot = line ? line.indexOf(i) : -1;
        if (spot >= 0) Object.assign(pad.goal, this.layout.podium[spot]);
        else pad.show(false, (i % 4) * 0.05);
      });
      if (winner) {
        const { score } = this.layout;
        this.burst.throw(winner, [...this.layout.podium, score[winner].pad]);
        this.layout.podium.forEach(({ x, y }) => this.ripples.drop(x, y, 1.2, 0.35));
      }
    }, 1500);
  }

  parkDragonfly() {
    const { menu, score } = this.layout;
    const entry = this.game.screen === 'entry';
    if (entry) {
      const { x, y, r } = menu.computer;
      this.dragonfly.flyTo(x + r * 0.3, y + r * 0.22, { size: r * 0.46, resting: true, facing: -0.5 });
    } else {
      const { x, y, r } = score.O.pad;
      this.dragonfly.flyTo(x + r * 0.15, y + r * 1.75, { size: Math.min(0.8, r * 0.75), facing: 0.5 });
    }
  }

  /** The computer looks at a pad or two, then hovers on its choice. */
  setFlight(flight) {
    clearInterval(this.flightTimer);
    if (!flight) return;
    let i = 0;
    const next = () => {
      const { x, y } = this.layout.cells[flight.path[i]];
      this.dragonfly.flyTo(x, y, { size: 0.95, facing: (i % 2 ? -1 : 1) * 0.35 });
      if (++i >= flight.path.length) clearInterval(this.flightTimer);
    };
    this.flightTimer = setInterval(next, flight.stopMs);
    next();
  }

  setTargets(rearm) {
    const { screen, mode, turn, board } = this.game;
    const { layout } = this;
    let targets = [];
    if (screen === 'entry') {
      targets = Object.entries(layout.menu).map(([id, box]) => ({ id, ...box, ms: config.dwellMs }));
      this.dwell.forgetOwners();
    } else if (screen === 'play') {
      if (mode === 'friends' || turn === 'X') {
        targets = layout.cells
          .map((box, id) => ({ id, ...box, r: box.r * 1.04, ms: config.dwellMs }))
          .filter(({ id }) => !board[id]);
      }
      targets.push({ id: 'home', ...layout.home, r: layout.home.r * 1.05, ms: config.homeDwellMs });
    }
    this.dwell.setTargets(targets, { rearm });
  }

  padOf(id) {
    if (id === 'home') return this.home;
    return this.menu[id] ?? this.cells[id];
  }

  /** Floor positions in world units */
  readPoints() {
    const { W, H } = this.layout;
    return this.field.list().map((p) => ({ id: p.id, x: (p.x - 0.5) * W, y: (0.5 - p.y) * H }));
  }

  react(points, dt) {
    // Walking makes waves; standing still makes a slow pulse
    const present = new Set();
    for (const p of points) {
      present.add(p.id);
      const old = this.trail.get(p.id);
      const rest = (old?.rest ?? 0) + dt;
      const moved = old ? Math.hypot(p.x - old.x, p.y - old.y) : 1;
      if (moved > 0.12) {
        this.ripples.drop(p.x, p.y, 0.42, Math.min(0.2, 0.05 + moved * 0.12));
        this.trail.set(p.id, { x: p.x, y: p.y, rest: 0 });
      } else if (rest > 0.75) {
        this.ripples.drop(p.x, p.y, 0.5, 0.07);
        this.trail.set(p.id, { ...old, rest: 0 });
      } else old.rest = rest;
    }
    for (const id of this.trail.keys()) if (!present.has(id)) this.trail.delete(id);

    for (const pad of this.pads) {
      pad.press = 0;
      pad.tilt.x = pad.tilt.y = 0;
      for (const p of points) {
        const dx = (p.x - pad.box.x) / pad.box.r;
        const dy = (p.y - pad.box.y) / pad.box.r;
        if (Math.hypot(dx, dy) < 1.05) {
          pad.press = 1;
          pad.tilt.x = dx;
          pad.tilt.y = dy;
        }
      }
    }
  }

  chooseWhereStanding(points, dt) {
    const { game } = this;
    const twoPlayers = game.screen === 'play' && game.mode === 'friends';
    const locked = this.dwell.update(points, dt * 1000, twoPlayers ? game.turn : null);
    for (const pad of this.pads) pad.progress = 0;
    for (const { id } of this.dwell.targets) {
      const pad = this.padOf(id);
      pad.progress = this.dwell.valueOf(id);
      if (typeof id === 'number') {
        const value = pad.progress > 0.02 ? 0.12 + pad.progress * BUD : 0;
        pad.setBloom(game.turn, value);
      }
    }
    if (locked !== null) this.choose(locked);
  }

  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    const elapsed = now - this.last;
    this.last = now;
    // A hidden tab can pause for minutes; never let that count as standing still
    const dt = MathUtils.clamp(elapsed / 1000, 0.001, 0.25);
    this.time += dt;
    this.watchSpeed(elapsed);
    if (!this.game) return;

    const points = this.readPoints();
    this.react(points, dt);
    this.chooseWhereStanding(points, dt);
    if (now - this.field.lastMove > config.idleMs) {
      this.field.lastMove = now;
      this.idle();
    }

    const { screen, turn } = this.game;
    this.feet.update(dt, points, screen === 'play' ? palette[turn].glow : palette.neutral);
    this.pads.forEach((pad) => pad.update(dt, this.time));
    Object.values(this.text).forEach((label) => label.update(dt));
    this.dragonfly.update(dt, this.time);
    this.burst.update(dt);
    this.koi.update(dt, this.time, points, this.layout.W, this.layout.H);

    this.pads.slice(0, MAX_SHADOWS).forEach((pad, i) => {
      const { x, y, r } = pad.box;
      this.water.shadows[i].set(x, y, r * pad.scale, pad.group.visible ? 1 : 0);
    });

    this.ripples.update(dt);
    this.shared.uRipple.value = this.ripples.texture;
    this.shared.uTime.value = this.time;
    this.water.renderUnder(this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  /** Lower the resolution a step at a time if the machine cannot keep up. */
  watchSpeed(elapsed) {
    if (elapsed > 400) return;
    this.slow.frames++;
    this.slow.ms += elapsed;
    if (this.slow.frames < 90) return;
    const average = this.slow.ms / this.slow.frames;
    this.slow = { frames: 0, ms: 0 };
    if (average > 24 && this.pixelRatio > config.minPixelRatio) {
      this.pixelRatio = Math.max(config.minPixelRatio, this.pixelRatio * 0.8);
      this.resize();
    }
  }

  resize() {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(width, height, false);

    this.layout = makeLayout(aspect);
    const { W, H } = this.layout;
    this.camera.aspect = aspect;
    this.camera.position.set(0, 0, H / 2 / Math.tan(MathUtils.degToRad(FOV / 2)));
    this.camera.updateProjectionMatrix();

    const cam = this.sun.shadow.camera;
    const reach = W / 2 + 1;
    Object.assign(cam, { left: -reach, right: reach, top: 6, bottom: -6, near: 1, far: 40 });
    cam.updateProjectionMatrix();

    if (this.aspect !== aspect) {
      this.aspect = aspect;
      this.ripples.resize(aspect);
      this.shared.uTexel.value.copy(this.ripples.texel);
      this.shared.uSize.value.set(W, H);
      this.applyLayout();
      if (this.game) {
        this.setTargets(false);
        if (this.game.screen === 'entry' || this.game.mode === 'computer') this.parkDragonfly();
      }
    }
    this.water.resize(W, H, this.renderer.getDrawingBufferSize(new Vector2()));
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.finale);
    clearInterval(this.flightTimer);
    this.observer.disconnect();
    Object.values(this.text).forEach((label) => label.dispose());
    this.water.dispose();
    this.ripples.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
