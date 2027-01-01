import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseAiMove } from '../src/ai.js';
import { DIFFICULTY_LEVELS } from '../src/difficulties.js';
import {
  AI,
  BOARD_SIZE,
  DIRECTIONS,
  TARGET_CAMPS,
  applyMove,
  createEmptyBoard,
  createInitialBoard,
  getLegalMoves,
  hasWon,
  rowOf,
} from '../src/halma.js';

function index(row, column) {
  return row * BOARD_SIZE + column;
}

function columnOf(cell) {
  return cell % BOARD_SIZE;
}

function sameMove(left, right) {
  return left && right && left.from === right.from && left.to === right.to;
}

function createWinningPosition() {
  const target = TARGET_CAMPS[AI];
  const targetSet = new Set(target);

  for (const emptyTarget of target) {
    for (const [rowStep, columnStep] of DIRECTIONS) {
      const row = rowOf(emptyTarget) + rowStep;
      const column = columnOf(emptyTarget) + columnStep;
      if (row < 0 || row >= BOARD_SIZE || column < 0 || column >= BOARD_SIZE) {
        continue;
      }
      const from = index(row, column);
      if (targetSet.has(from)) {
        continue;
      }

      const board = createEmptyBoard();
      for (const cell of target) {
        if (cell !== emptyTarget) {
          board[cell] = AI;
        }
      }
      board[from] = AI;
      const winningMove = getLegalMoves(board, AI).find((move) => {
        return move.from === from && move.to === emptyTarget && hasWon(applyMove(board, move), AI);
      });
      if (winningMove) {
        return { board, winningMove };
      }
    }
  }
  throw new Error('Keine Gewinnstellung gefunden');
}

test('jede Schwierigkeitsstufe liefert einen legalen Zug', () => {
  const board = createInitialBoard();
  const legalMoves = getLegalMoves(board, AI);

  for (const level of DIFFICULTY_LEVELS) {
    const move = chooseAiMove(board, AI, level.id, {
      random: () => 0.5,
      timeLimit: 30,
    });
    assert.ok(
      legalMoves.some((legalMove) => sameMove(legalMove, move)),
      `${level.label} lieferte keinen legalen Zug`,
    );
  }
});

test('sehr einfach wählt zufällig aus den legalen Zügen', () => {
  const board = createInitialBoard();
  const legalMoves = getLegalMoves(board, AI);
  const move = chooseAiMove(board, AI, 'sehr-einfach', { random: () => 0 });
  assert.ok(sameMove(move, legalMoves[0]));
});

test('schwer findet einen sofortigen Sieg', () => {
  const { board, winningMove } = createWinningPosition();
  const move = chooseAiMove(board, AI, 'schwer', {
    random: () => 0.99,
    timeLimit: 1000,
  });
  assert.ok(sameMove(move, winningMove));
  assert.equal(hasWon(applyMove(board, move), AI), true);
});

test('ohne legale Züge gibt die KI keinen Zug zurück', () => {
  assert.equal(chooseAiMove(createEmptyBoard(), AI, 'unmoeglich'), null);
});
