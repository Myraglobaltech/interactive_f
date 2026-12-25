import { config } from './config.js';
import { createComputer } from './game/computer.js';
import { initial, reducer } from './game/reducer.js';
import { PointerField } from './input/PointerField.js';
import { PondScene } from './scene/PondScene.js';

const fontAssets = [
  ['Modak', 'modak-latin-400-normal.woff2'],
  ['Shrikhand', 'shrikhand-latin-400-normal.woff2'],
];

const fontsReady = Promise.all(fontAssets.map(async ([family, file]) => {
  const url = new URL(`./assets/${file}`, import.meta.url);
  const font = await new FontFace(family, `url("${url.href}")`).load();
  document.fonts.add(font);
})).catch((error) => {
  console.error('Could not load Lily Pond fonts:', error);
});

const lilyTicTacToe = {
  id: 'lily_tic_tac_toe',
  title: 'Lily Pond Tic Tac Toe',
  icon: '🌸',
  desc: 'Place X and O on lily pads to make three in a row',
  duration: 120,
  usesSharedDuration: true,
  singlePlayerOnly: false,

  init() {
    this.active = true;
    this.mode = window.gameMode === 'multi' ? 'friends' : 'computer';
    this.field = new PointerField();
    this.computer = createComputer();
    this.state = reducer(initial, { type: 'start', mode: this.mode });
    if (this.mode === 'computer') this.computer.startRound();

    const container = document.getElementById('floor-container');
    if (!container) throw new Error('Lily Pond Tic Tac Toe requires the game-library floor container.');

    this.overlay = document.createElement('div');
    Object.assign(this.overlay.style, {
      position: 'absolute',
      inset: '0',
      zIndex: '4',
      overflow: 'hidden',
      pointerEvents: 'none',
    });

    this.status = document.createElement('div');
    Object.assign(this.status.style, {
      position: 'absolute',
      inset: '0',
      display: 'grid',
      placeItems: 'center',
      color: '#fff7df',
      font: '700 clamp(18px, 3vw, 32px) "Fredoka", sans-serif',
      textShadow: '0 2px 12px #163c37',
    });
    this.status.textContent = 'Preparing the lily pond…';
    this.overlay.appendChild(this.status);
    container.appendChild(this.overlay);

    fontsReady.then(() => {
      if (!this.active) return;
      try {
        this.scene = new PondScene(this.overlay, this.field, {
          choose: (target) => this.choose(target),
          idle: () => this.resetRound(),
        });
        this.scene.setGame(this.state);
        this.status.remove();
        this.status = null;
        this.scheduleComputerMove();
      } catch (error) {
        console.error('Could not initialize Lily Pond Tic Tac Toe:', error);
        this.status.textContent = 'Unable to start the game. Check WebGL support and reload.';
      }
    });
  },

  update(_ctx, _width, _height, inputs, addScore) {
    if (!this.active || !this.field) return;
    this.addScore = addScore;

    (Array.isArray(inputs) ? inputs : []).forEach((point, index) => {
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)
        || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return;
      const sourceId = point.id ?? point.trackId;
      const id = `host:${typeof sourceId === 'string' || typeof sourceId === 'number' ? sourceId : index}`;
      this.field.set(id, point.x, point.y);
    });
    this.field.expire('host:', config.graceMs);
  },

  choose(target) {
    if (!this.active || !this.state) return;
    if (target === 'home') {
      this.resetRound();
      return;
    }
    if (Number.isInteger(target) && this.state.screen === 'play') {
      this.dispatch({ type: 'place', cell: target, mark: this.state.turn });
    }
  },

  resetRound() {
    if (this.active && this.state) this.dispatch({ type: 'start', mode: this.mode });
  },

  dispatch(action) {
    const previous = this.state;
    const next = reducer(previous, action);
    if (next === previous) return;

    clearTimeout(this.computerTimer);
    clearTimeout(this.resultTimer);
    this.scene?.setFlight(null);

    if (previous.screen === 'play' && next.screen === 'result' && this.mode === 'computer') {
      this.computer.endRound(next.winner);
    }
    if (next.screen === 'play' && next.round !== previous.round && this.mode === 'computer') {
      this.computer.startRound();
    }

    this.state = next;
    this.scene?.setGame(next);

    if (next.screen === 'result') {
      if (next.winner && typeof this.addScore === 'function') {
        if (next.mode === 'computer' && next.winner === 'X') {
          this.addScore(100);
        } else if (next.mode === 'friends') {
          this.addScore(100, next.winner === 'O' ? 0.75 : 0.25);
        }
      }
      this.resultTimer = setTimeout(() => this.dispatch({ type: 'next' }), config.resultMs);
    } else {
      this.scheduleComputerMove();
    }
  },

  scheduleComputerMove() {
    if (!this.active || !this.scene || this.mode !== 'computer'
      || this.state?.screen !== 'play' || this.state.turn !== 'O') return;

    const cell = this.computer.chooseCell(this.state.board);
    if (!Number.isInteger(cell)) return;
    const flight = this.computer.planFlight(this.state.board, cell);
    this.scene.setFlight(flight);
    this.computerTimer = setTimeout(
      () => this.dispatch({ type: 'place', cell, mark: 'O' }),
      flight.path.length * flight.stopMs + 350,
    );
  },

  stop() {
    this.active = false;
    clearTimeout(this.computerTimer);
    clearTimeout(this.resultTimer);
    this.scene?.dispose();
    this.scene = null;
    this.overlay?.remove();
    this.overlay = null;
    this.status = null;
    this.field = null;
    this.computer = null;
  },
};

export default lilyTicTacToe;
