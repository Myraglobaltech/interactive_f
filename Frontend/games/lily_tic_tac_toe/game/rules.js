export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export const emptyBoard = () => Array(9).fill(null);
export const other = (mark) => (mark === 'X' ? 'O' : 'X');
export const freeCells = (board) => board.flatMap((mark, i) => (mark ? [] : [i]));

export function findWin(board) {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return null;
}

export function withMark(board, cell, mark) {
  const next = board.slice();
  next[cell] = mark;
  return next;
}

/** Cells where `mark` would complete a line right now. */
export const winningCells = (board, mark) =>
  freeCells(board).filter((cell) => findWin(withMark(board, cell, mark)));
