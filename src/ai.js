import {
  CELL_COUNT,
  TARGET_CAMPS,
  applyMove,
  columnOf,
  countInTarget,
  getLegalMoves,
  getWinner,
  hasWon,
  isInHomeCamp,
  isInTargetCamp,
  otherPlayer,
  rowOf,
} from './halma.js';

const WIN_SCORE = 1_000_000;
const INFINITY = 2_000_000;

const LEVEL_CONFIG = Object.freeze({
  'sehr-einfach': {
    maxDepth: 0,
    randomChance: 1,
    noise: 0,
    choiceCount: 1,
    timeLimit: 50,
    rootLimit: 0,
    branchLimit: 0,
  },
  einfach: {
    maxDepth: 1,
    randomChance: 0.5,
    noise: 120,
    choiceCount: 4,
    timeLimit: 120,
    rootLimit: 14,
    branchLimit: 8,
  },
  mittel: {
    maxDepth: 1,
    randomChance: 0.04,
    noise: 30,
    choiceCount: 2,
    timeLimit: 180,
    rootLimit: 22,
    branchLimit: 10,
  },
  schwer: {
    maxDepth: 2,
    randomChance: 0,
    noise: 0,
    choiceCount: 1,
    timeLimit: 500,
    rootLimit: 20,
    branchLimit: 10,
  },
  'sehr-schwer': {
    maxDepth: 3,
    randomChance: 0,
    noise: 0,
    choiceCount: 1,
    timeLimit: 1100,
    rootLimit: 26,
    branchLimit: 12,
  },
  unmoeglich: {
    maxDepth: 4,
    randomChance: 0,
    noise: 0,
    choiceCount: 1,
    timeLimit: 2000,
    rootLimit: 32,
    branchLimit: 14,
  },
});

function buildDistanceMap(player) {
  const distances = Array(CELL_COUNT).fill(0);
  const target = TARGET_CAMPS[player];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const row = rowOf(index);
    const column = columnOf(index);
    let minimum = BOARD_DISTANCE_LIMIT;
    for (const targetIndex of target) {
      const distance = Math.max(
        Math.abs(row - rowOf(targetIndex)),
        Math.abs(column - columnOf(targetIndex)),
      );
      minimum = Math.min(minimum, distance);
    }
    distances[index] = minimum;
  }
  return distances;
}

const BOARD_DISTANCE_LIMIT = 32;
const DISTANCE_MAPS = Object.freeze({
  1: buildDistanceMap(1),
  2: buildDistanceMap(2),
});
const DISTANCE_COSTS = Array.from({ length: BOARD_DISTANCE_LIMIT + 1 }, (_, distance) => {
  return distance * 14 + distance * distance * 4;
});

function getFeatures(board, player) {
  let cost = 0;
  let maximumDistance = 0;
  let targetPieces = 0;
  let homePieces = 0;
  const distances = DISTANCE_MAPS[player];

  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (board[index] !== player) {
      continue;
    }
    const distance = distances[index];
    cost += DISTANCE_COSTS[distance];
    maximumDistance = Math.max(maximumDistance, distance);
    if (isInTargetCamp(index, player)) {
      targetPieces += 1;
    }
    if (isInHomeCamp(index, player)) {
      homePieces += 1;
    }
  }

  return { cost, maximumDistance, targetPieces, homePieces };
}

export function evaluateBoard(board, aiPlayer) {
  const opponent = otherPlayer(aiPlayer);
  const own = getFeatures(board, aiPlayer);
  const enemy = getFeatures(board, opponent);

  return (
    enemy.cost -
    own.cost +
    (own.targetPieces - enemy.targetPieces) * 220 +
    (enemy.homePieces - own.homePieces) * 55 +
    (enemy.maximumDistance - own.maximumDistance) * 30
  );
}

function movePriority(board, move, player) {
  const distances = DISTANCE_MAPS[player];
  const distanceBefore = distances[move.from];
  const distanceAfter = distances[move.to];
  let priority = (distanceBefore - distanceAfter) * 34 - distanceAfter * 2;

  if (isInTargetCamp(move.to, player)) {
    priority += 420;
  }
  if (isInTargetCamp(move.from, player) && !isInTargetCamp(move.to, player)) {
    priority -= 480;
  }
  if (isInHomeCamp(move.from, player) && !isInHomeCamp(move.to, player)) {
    priority += 90;
  }
  if (!isInHomeCamp(move.from, player) && isInHomeCamp(move.to, player)) {
    priority -= 100;
  }

  priority += move.jumps * 6;

  if (
    countInTarget(board, player) === 18 &&
    isInTargetCamp(move.to, player) &&
    !isInTargetCamp(move.from, player)
  ) {
    priority += WIN_SCORE;
  }

  return priority;
}

function orderMoves(board, moves, player) {
  return moves
    .map((move, index) => ({
      move,
      index,
      priority: movePriority(board, move, player),
    }))
    .sort((left, right) => right.priority - left.priority || left.index - right.index);
}

function randomMove(moves, random) {
  const index = Math.min(moves.length - 1, Math.floor(random() * moves.length));
  return moves[index];
}

function chooseOnePly(board, moves, player, config, random) {
  const ranked = moves
    .map((move, index) => {
      const next = applyMove(board, move);
      const won = hasWon(next, player);
      const noise = won ? 0 : (random() - 0.5) * config.noise;
      return {
        move,
        index,
        score: won ? WIN_SCORE : evaluateBoard(next, player) + noise,
      };
    })
    .sort((left, right) => right.score - left.score || left.index - right.index);

  const choiceCount = Math.min(config.choiceCount, ranked.length);
  const choice = Math.min(choiceCount - 1, Math.floor(random() * choiceCount));
  return ranked[choice].move;
}

class SearchTimeout extends Error {}

function checkTime(context) {
  if ((context.stats.nodes & 63) === 0 && Date.now() > context.deadline) {
    throw new SearchTimeout();
  }
}

function transpositionKey(board, player) {
  return `${player}:${board.join('')}`;
}

function search(board, currentPlayer, aiPlayer, depth, alpha, beta, context) {
  context.stats.nodes += 1;
  checkTime(context);

  const winner = getWinner(board);
  if (winner) {
    return winner === aiPlayer ? WIN_SCORE + depth : -WIN_SCORE - depth;
  }
  if (depth <= 0) {
    return evaluateBoard(board, aiPlayer);
  }

  const key = transpositionKey(board, currentPlayer);
  const cached = context.transpositions.get(key);
  const originalAlpha = alpha;
  const originalBeta = beta;

  if (cached && cached.depth >= depth) {
    if (cached.flag === 'exact') {
      return cached.score;
    }
    if (cached.flag === 'lower') {
      alpha = Math.max(alpha, cached.score);
    } else if (cached.flag === 'upper') {
      beta = Math.min(beta, cached.score);
    }
    if (alpha >= beta) {
      return cached.score;
    }
  }

  const moves = getLegalMoves(board, currentPlayer);
  if (moves.length === 0) {
    return 0;
  }

  const ordered = orderMoves(board, moves, currentPlayer).slice(0, context.config.branchLimit);
  const maximizing = currentPlayer === aiPlayer;
  let bestScore = maximizing ? -INFINITY : INFINITY;

  for (const { move } of ordered) {
    const next = applyMove(board, move);
    const score = search(
      next,
      otherPlayer(currentPlayer),
      aiPlayer,
      depth - 1,
      alpha,
      beta,
      context,
    );

    if (maximizing) {
      bestScore = Math.max(bestScore, score);
      alpha = Math.max(alpha, bestScore);
    } else {
      bestScore = Math.min(bestScore, score);
      beta = Math.min(beta, bestScore);
    }
    if (alpha >= beta) {
      break;
    }
  }

  let flag = 'exact';
  if (bestScore <= originalAlpha) {
    flag = 'upper';
  } else if (bestScore >= originalBeta) {
    flag = 'lower';
  }

  if (context.transpositions.size > 20_000) {
    context.transpositions.clear();
  }
  context.transpositions.set(key, { depth, score: bestScore, flag });
  return bestScore;
}

function searchRoot(board, moves, player, depth, context) {
  const ordered = orderMoves(board, moves, player).slice(0, context.config.rootLimit);
  let alpha = -INFINITY;
  let bestScore = -INFINITY;
  let bestMove = ordered[0].move;

  for (const { move } of ordered) {
    if (Date.now() > context.deadline) {
      throw new SearchTimeout();
    }
    const next = applyMove(board, move);
    const score = search(
      next,
      otherPlayer(player),
      player,
      depth - 1,
      alpha,
      INFINITY,
      context,
    );
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    alpha = Math.max(alpha, bestScore);
  }

  return { move: bestMove, score: bestScore };
}

export function chooseAiMove(board, player, difficulty = 'mittel', options = {}) {
  const config = LEVEL_CONFIG[difficulty] ?? LEVEL_CONFIG.mittel;
  const random = options.random ?? Math.random;
  const moves = getLegalMoves(board, player);

  if (moves.length === 0) {
    return null;
  }
  if (config.maxDepth === 0) {
    return randomMove(moves, random);
  }
  if (config.randomChance > 0 && random() < config.randomChance) {
    return randomMove(moves, random);
  }
  if (config.maxDepth === 1) {
    return chooseOnePly(board, moves, player, config, random);
  }

  const timeLimit = Math.max(1, options.timeLimit ?? config.timeLimit);
  const context = {
    config,
    deadline: Date.now() + timeLimit,
    stats: { nodes: 0 },
    transpositions: new Map(),
  };
  let bestMove = orderMoves(board, moves, player)[0].move;

  for (let depth = 1; depth <= config.maxDepth; depth += 1) {
    try {
      const result = searchRoot(board, moves, player, depth, context);
      bestMove = result.move;
      if (Math.abs(result.score) >= WIN_SCORE) {
        break;
      }
    } catch (error) {
      if (!(error instanceof SearchTimeout)) {
        throw error;
      }
      break;
    }
  }

  return bestMove;
}

export const AI_LEVEL_CONFIG = LEVEL_CONFIG;
