import { LINES, findWin, freeCells, other, winningCells, withMark } from './rules.js';

const ME = 'O';
const THEM = 'X';

function minimax(board, turn) {
  const win = findWin(board);
  if (win) return win.winner === ME ? 1 : -1;
  const cells = freeCells(board);
  if (!cells.length) return 0;
  const scores = cells.map((cell) => minimax(withMark(board, cell, turn), other(turn)));
  return turn === ME ? Math.max(...scores) : Math.min(...scores);
}

const isDiagonal = (cell, board) =>
  [[0, 4, 8], [2, 4, 6]].some(
    (line) => line.includes(cell) && line.every((i) => i === cell || board[i] === THEM),
  );

/** Lines that still only hold our marks after playing `cell`, with 2+ of them. */
const attacks = (board, cell) => {
  const next = withMark(board, cell, ME);
  return LINES.filter(
    (line) =>
      line.includes(cell) &&
      line.every((i) => next[i] !== THEM) &&
      line.filter((i) => next[i] === ME).length > 1,
  ).length;
};

/**
 * An opponent that loses the way people do.
 *
 * Each round it is either "careful" (never loses) or "eager". When eager it
 * takes its wins, but it chases its own lines: it walks into forks, and
 * sometimes misses a block because it is busy attacking. It never makes a
 * pointless move. The mix shifts with the results, so neither side runs away.
 */
export function createComputer(random = Math.random) {
  let eager = true;
  let balance = 0; // > 0: the computer has been winning

  const pick = (cells) => cells[Math.floor(random() * cells.length)];
  const pickWeighted = (cells, weight) => {
    const weights = cells.map(weight);
    let roll = random() * weights.reduce((a, b) => a + b, 0);
    return cells.find((_, i) => (roll -= weights[i]) < 0) ?? cells[0];
  };

  return {
    startRound() {
      eager = random() < Math.min(0.95, Math.max(0.35, 0.78 + balance * 0.2));
    },

    endRound(winner) {
      if (winner === ME) balance = Math.min(4, balance + 1);
      else if (winner === THEM) balance = Math.max(-2, balance - 1);
      // A draw leaves the balance as it is
    },

    chooseCell(board) {
      const free = freeCells(board);
      const wins = winningCells(board, ME);
      // After two wins in a row it can overlook its own winning pad as well,
      // so a young player is never stuck losing.
      const overlooks = balance >= 2 && random() < 0.45 + balance * 0.1;
      if (wins.length && !overlooks) return pick(wins);

      const threats = winningCells(board, THEM);
      if (threats.length) {
        const attacking = free.filter((c) => !threats.includes(c) && attacks(board, c));
        // Diagonals are the ones real players overlook.
        const missChance = (isDiagonal(threats[0], board) ? 0.5 : 0.22) + Math.max(0, balance) * 0.12;
        if (eager && attacking.length && random() < missChance) return pick(attacking);
        return pick(threats);
      }

      if (!eager) {
        const scored = free.map((c) => [c, minimax(withMark(board, c, ME), THEM)]);
        const best = Math.max(...scored.map(([, s]) => s));
        return pick(scored.filter(([, s]) => s === best).map(([c]) => c));
      }
      return pickWeighted(free, (c) => 1 + attacks(board, c) * 3 + (c === 4 ? 1 : 0));
    },

    /** Pads to hover over before settling on `cell`, and how long to take. */
    planFlight(board, cell) {
      const others = freeCells(board).filter((c) => c !== cell);
      const stops = Math.min(others.length, random() < 0.45 ? 2 : 1);
      const path = [];
      while (path.length < stops) {
        const stop = pick(others.filter((c) => !path.includes(c)));
        path.push(stop);
      }
      path.push(cell);
      return { path, stopMs: 650 + random() * 300 };
    },
  };
}
