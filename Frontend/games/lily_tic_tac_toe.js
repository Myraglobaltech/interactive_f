window.FLOOR_GAMES = window.FLOOR_GAMES || {};

window.FLOOR_GAMES.lily_tic_tac_toe = {
  id: 'lily_tic_tac_toe',
  title: 'Lily Pond Tic Tac Toe',
  icon: '🌸',
  desc: 'Place X and O on lily pads to make three in a row',
  duration: 120,
  usesSharedDuration: true,
  singlePlayerOnly: false,

  init() {
    this.active = true;
    this.pendingUpdate = null;
    this.runtime = null;

    import('./lily_tic_tac_toe/runtime.js')
      .then(({ default: runtime }) => {
        if (!this.active) return;
        this.runtime = runtime;
        runtime.init();
        if (this.pendingUpdate) runtime.update(...this.pendingUpdate);
      })
      .catch((error) => {
        if (!this.active) return;
        console.error('Could not load Lily Pond Tic Tac Toe:', error);
        const container = document.getElementById('floor-container');
        if (!container) return;

        this.errorElement = document.createElement('div');
        Object.assign(this.errorElement.style, {
          position: 'absolute',
          inset: '0',
          zIndex: '4',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          color: '#fff7df',
          background: 'rgba(7, 30, 53, 0.94)',
          font: '700 clamp(18px, 3vw, 32px) "Fredoka", sans-serif',
          textAlign: 'center',
        });
        this.errorElement.textContent = 'Could not load Lily Pond Tic Tac Toe. Please return to the games and try again.';
        container.appendChild(this.errorElement);
      });
  },

  update(ctx, width, height, inputs, addScore, level, endGame, metadata) {
    if (!this.active) return;
    this.pendingUpdate = [ctx, width, height, inputs, addScore, level, endGame, metadata];
    this.runtime?.update(...this.pendingUpdate);
  },

  stop() {
    this.active = false;
    this.runtime?.stop();
    this.runtime = null;
    this.pendingUpdate = null;
    this.errorElement?.remove();
    this.errorElement = null;
  },
};
