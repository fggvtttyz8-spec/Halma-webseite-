export const BOARD_SIZE = 16;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;
export const EMPTY = 0;
export const HUMAN = 1;
export const AI = 2;
export const PIECES_PER_PLAYER = 19;

export const DIRECTIONS = Object.freeze([
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
]);

function buildCamp(corner) {
  const cells = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let column = 0; column < BOARD_SIZE; column += 1) {
      const verticalDistance = corner.startsWith('top') ? row : BOARD_SIZE - 1 - row;
      const horizontalDistance = corner.endsWith('left') ? column : BOARD_SIZE - 1 - column;
      if (
        verticalDistance <= 4 &&
        horizontalDistance <= 4 &&
        verticalDistance + horizontalDistance <= 5
      ) {
        cells.push(row * BOARD_SIZE + column);
      }
    }
  }
  return Object.freeze(cells);
}

const TOP_RIGHT_CAMP = buildCamp('top-right');
const BOTTOM_LEFT_CAMP = buildCamp('bottom-left');

export const HOME_CAMPS = Object.freeze({
  [HUMAN]: BOTTOM_LEFT_CAMP,
  [AI]: TOP_RIGHT_CAMP,
});

export const TARGET_CAMPS = Object.freeze({
  [HUMAN]: TOP_RIGHT_CAMP,
  [AI]: BOTTOM_LEFT_CAMP,
});

const HOME_CAMPS_SETS = Object.freeze({
  [HUMAN]: new Set(HOME_CAMPS[HUMAN]),
  [AI]: new Set(HOME_CAMPS[AI]),
});

const TARGET_CAMPS_SETS = Object.freeze({
  [HUMAN]: new Set(TARGET_CAMPS[HUMAN]),
  [AI]: new Set(TARGET_CAMPS[AI]),
});

export function otherPlayer(player) {
  if (player !== HUMAN && player !== AI) {
    throw new Error(`Ungültiger Spieler: ${player}`);
  }
  return player === HUMAN ? AI : HUMAN;
}

export function createEmptyBoard() {
  return Array(CELL_COUNT).fill(EMPTY);
}

export function createInitialBoard() {
  const board = createEmptyBoard();
  for (const index of HOME_CAMPS[HUMAN]) {
    board[index] = HUMAN;
  }
  for (const index of HOME_CAMPS[AI]) {
    board[index] = AI;
  }
  return board;
}

export function rowOf(index) {
  return Math.floor(index / BOARD_SIZE);
}

export function columnOf(index) {
  return index % BOARD_SIZE;
}

export function coordinateLabel(index) {
  return `${String.fromCharCode(65 + columnOf(index))}${BOARD_SIZE - rowOf(index)}`;
}

export function isInside(row, column) {
  return row >= 0 && row < BOARD_SIZE && column >= 0 && column < BOARD_SIZE;
}

export function isInHomeCamp(index, player) {
  return HOME_CAMPS_SETS[player].has(index);
}

export function isInTargetCamp(index, player) {
  return TARGET_CAMPS_SETS[player].has(index);
}

export function countInTarget(board, player) {
  let count = 0;
  for (const index of TARGET_CAMPS[player]) {
    if (board[index] === player) {
      count += 1;
    }
  }
  return count;
}

export function hasWon(board, player) {
  return countInTarget(board, player) === PIECES_PER_PLAYER;
}

export function getWinner(board) {
  if (hasWon(board, HUMAN)) {
    return HUMAN;
  }
  if (hasWon(board, AI)) {
    return AI;
  }
  return EMPTY;
}

function addMove(moves, move) {
  const key = `${move.from}:${move.to}`;
  if (!moves.has(key)) {
    moves.set(key, move);
  }
}

export function getLegalMoves(board, player) {
  if (player !== HUMAN && player !== AI) {
    throw new Error(`Ungültiger Spieler: ${player}`);
  }

  const moves = new Map();

  for (let from = 0; from < CELL_COUNT; from += 1) {
    if (board[from] !== player) {
      continue;
    }

    const fromRow = rowOf(from);
    const fromColumn = columnOf(from);

    for (const [rowStep, columnStep] of DIRECTIONS) {
      const row = fromRow + rowStep;
      const column = fromColumn + columnStep;
      if (!isInside(row, column)) {
        continue;
      }
      const to = row * BOARD_SIZE + column;
      if (board[to] === EMPTY) {
        addMove(moves, { from, to, path: [from, to], jumps: 0 });
      }
    }

    const work = board.slice();
    const visited = new Set([from]);
    work[from] = EMPTY;

    function collectJumps(current, path) {
      const currentRow = rowOf(current);
      const currentColumn = columnOf(current);

      for (const [rowStep, columnStep] of DIRECTIONS) {
        const middleRow = currentRow + rowStep;
        const middleColumn = currentColumn + columnStep;
        const landingRow = currentRow + rowStep * 2;
        const landingColumn = currentColumn + columnStep * 2;

        if (!isInside(landingRow, landingColumn)) {
          continue;
        }

        const middle = middleRow * BOARD_SIZE + middleColumn;
        const to = landingRow * BOARD_SIZE + landingColumn;

        if (work[middle] === EMPTY || work[to] !== EMPTY || visited.has(to)) {
          continue;
        }

        const nextPath = [...path, to];
        work[current] = EMPTY;
        work[to] = player;
        visited.add(to);

        addMove(moves, {
          from,
          to,
          path: nextPath,
          jumps: nextPath.length - 1,
        });

        collectJumps(to, nextPath);

        visited.delete(to);
        work[to] = EMPTY;
        if (current !== from) {
          work[current] = player;
        }
      }
    }

    collectJumps(from, [from]);
  }

  return [...moves.values()];
}

export function applyMove(board, move) {
  const next = board.slice();
  applyMoveInPlace(next, move);
  return next;
}

export function applyMoveInPlace(board, move) {
  const player = board[move.from];
  if (player === EMPTY) {
    throw new Error('Am Startfeld befindet sich kein Stein.');
  }
  if (board[move.to] !== EMPTY && move.to !== move.from) {
    throw new Error('Das Zielfeld ist nicht frei.');
  }
  board[move.from] = EMPTY;
  board[move.to] = player;
  return board;
}
