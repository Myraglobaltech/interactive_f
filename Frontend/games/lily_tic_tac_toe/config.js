const query = new URLSearchParams(globalThis.location?.search ?? '');

export const config = {
  // How long someone must stay on a pad before it locks.
  dwellMs: 1500,
  // The corner "home" pad takes longer, so nobody leaves a game by accident.
  homeDwellMs: 2500,
  // LiDAR can lose a foot for a few frames. Shorter gaps than this are ignored.
  graceMs: 200,
  // Time from the winning move to the next round.
  resultMs: 6500,
  // Nobody moving for this long returns to the entry screen.
  idleMs: 60000,

  // WebSocket that sends player positions. Can also be set in the address:
  // index.html?lidar=ws://localhost:8080
  lidarUrl: query.get('lidar') ?? '',
  // Mirror the incoming LiDAR positions if the sensor is mounted the other way.
  flipX: query.has('flipx'),
  flipY: query.has('flipy'),

  // Render resolution. Drops by itself on slow machines.
  maxPixelRatio: 1.5,
  minPixelRatio: 0.6,

  text: {
    title: 'Tic Tac Toe',
    friends: '2 players',
    computer: 'Computer',
    win: { X: 'Pink wins', O: 'Gold wins' },
    soloWin: { X: 'You win', O: 'Computer wins' },
    draw: 'Draw',
  },
};
