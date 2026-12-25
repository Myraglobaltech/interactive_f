import { emptyBoard, findWin, other, withMark } from './rules.js';

export const initial = {
  screen: 'entry',
  mode: 'friends',
  board: emptyBoard(),
  starter: 'X',
  turn: 'X',
  scores: { X: 0, O: 0 },
  winner: null,
  line: null,
  round: 0,
};

export function reducer(state, action) {
  switch (action.type) {
    case 'start':
      return { ...initial, screen: 'play', mode: action.mode, round: state.round + 1 };
    case 'place': {
      if (state.screen !== 'play' || state.board[action.cell] || action.mark !== state.turn) return state;
      const board = withMark(state.board, action.cell, state.turn);
      const win = findWin(board);
      if (win) {
        const scores = { ...state.scores, [win.winner]: state.scores[win.winner] + 1 };
        return { ...state, board, scores, ...win, screen: 'result' };
      }
      if (board.every(Boolean)) return { ...state, board, screen: 'result' };
      return { ...state, board, turn: other(state.turn) };
    }
    case 'next': {
      if (state.screen !== 'result') return state;
      const starter = other(state.starter);
      return {
        ...state,
        screen: 'play',
        board: emptyBoard(),
        starter,
        turn: starter,
        winner: null,
        line: null,
        round: state.round + 1,
      };
    }
    case 'home':
      return { ...initial, round: state.round + 1 };
    default:
      return state;
  }
}
