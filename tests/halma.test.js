import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI,
  BOARD_SIZE,
  CELL_COUNT,
  DIRECTIONS,
  EMPTY,
  HOME_CAMPS,
  HUMAN,
  PIECES_PER_PLAYER,
  TARGET_CAMPS,
  applyMove,
  coordinateLabel,
  createEmptyBoard,
  createInitialBoard,
  getLegalMoves,
  getWinner,
  hasWon,
  rowOf,
} from '../src/halma.js';

function index(row, column) {
  return row * BOARD_SIZE + column;
}

test('die Startformation hat zwei getrennte Camps mit je 19 Steinen', () => {
  const board = createInitialBoard();
  assert.equal(board.length, CELL_COUNT);
  assert.equal(HOME_CAMPS[HUMAN].length, PIECES_PER_PLAYER);
  assert.equal(HOME_CAMPS[AI].length, PIECES_PER_PLAYER);
  assert.equal(board.filter((cell) => cell === HUMAN).length, PIECES_PER_PLAYER);
  assert.equal(board.filter((cell) => cell === AI).length, PIECES_PER_PLAYER);
  assert.equal(board.filter((cell) => cell === EMPTY).length, CELL_COUNT - 38);

  for (const cell of HOME_CAMPS[HUMAN]) {
    assert.equal(board[cell], HUMAN);
    assert.equal(rowOf(cell) >= 11, true);
  }
  for (const cell of HOME_CAMPS[AI]) {
    assert.equal(board[cell], AI);
    assert.equal(rowOf(cell) <= 4, true);
  }
  assert.deepEqual(TARGET_CAMPS[HUMAN], HOME_CAMPS[AI]);
  assert.deepEqual(TARGET_CAMPS[AI], HOME_CAMPS[HUMAN]);
});

test('ein freier Stein kann in alle acht Nachbarfelder ziehen', () => {
  const board = createEmptyBoard();
  const from = index(8, 8);
  board[from] = HUMAN;
  const moves = getLegalMoves(board, HUMAN);
  assert.equal(moves.length, 8);
  assert.equal(moves.every((move) => move.from === from && move.jumps === 0), true);
  assert.deepEqual(
    new Set(moves.map((move) => move.to)),
    new Set(DIRECTIONS.map(([row, column]) => index(8 + row, 8 + column))),
  );
});

test('Sprünge dürfen über eigene und gegnerische Steine gehen und unterbrochen werden', () => {
  const board = createEmptyBoard();
  const from = index(8, 8);
  const firstLanding = index(8, 10);
  const secondLanding = index(10, 12);
  board[from] = HUMAN;
  board[index(8, 9)] = AI;
  board[index(9, 11)] = HUMAN;

  const moves = getLegalMoves(board, HUMAN);
  const singleJump = moves.find((move) => move.from === from && move.to === firstLanding);
  const doubleJump = moves.find((move) => move.from === from && move.to === secondLanding);

  assert.ok(singleJump);
  assert.equal(singleJump.jumps, 1);
  assert.ok(doubleJump);
  assert.equal(doubleJump.jumps, 2);
  assert.deepEqual(doubleJump.path, [from, firstLanding, secondLanding]);

  const next = applyMove(board, doubleJump);
  assert.equal(next[from], EMPTY);
  assert.equal(next[firstLanding], EMPTY);
  assert.equal(next[secondLanding], HUMAN);
  assert.equal(next[index(8, 9)], AI);
  assert.equal(next[index(9, 11)], HUMAN);
});

test('Zielfelder sind eindeutig und belegte Felder können nicht betreten werden', () => {
  const board = createInitialBoard();
  const moves = getLegalMoves(board, HUMAN);
  const keys = moves.map((move) => `${move.from}:${move.to}`);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(moves.every((move) => board[move.to] === EMPTY), true);
  assert.throws(() => applyMove(board, { from: HOME_CAMPS[HUMAN][0], to: HOME_CAMPS[HUMAN][1] }));
});

test('das vollständige gegnerische Camp gewinnt die Partie', () => {
  const humanBoard = createEmptyBoard();
  for (const cell of TARGET_CAMPS[HUMAN]) {
    humanBoard[cell] = HUMAN;
  }
  assert.equal(hasWon(humanBoard, HUMAN), true);
  assert.equal(getWinner(humanBoard), HUMAN);

  const aiBoard = createEmptyBoard();
  for (const cell of TARGET_CAMPS[AI]) {
    aiBoard[cell] = AI;
  }
  assert.equal(hasWon(aiBoard, AI), true);
  assert.equal(getWinner(aiBoard), AI);
});

test('Koordinaten laufen von A16 bis P1', () => {
  assert.equal(coordinateLabel(0), 'A16');
  assert.equal(coordinateLabel(CELL_COUNT - 1), 'P1');
  assert.equal(coordinateLabel(index(15, 0)), 'A1');
});
