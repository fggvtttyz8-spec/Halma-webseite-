import { DEFAULT_DIFFICULTY, isDifficulty } from './difficulties.js';

export const STATS_STORAGE_KEY = 'halma-webseite:stats:v1';
export const DIFFICULTY_STORAGE_KEY = 'halma-webseite:difficulty:v1';

export function normalizeStats(value) {
  const source = value && typeof value === 'object' ? value : {};
  const normalizeNumber = (number) => {
    const parsed = Number(number);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  };
  const currentStreak = normalizeNumber(source.currentStreak);
  return {
    currentStreak,
    bestStreak: Math.max(currentStreak, normalizeNumber(source.bestStreak)),
    wins: normalizeNumber(source.wins),
    losses: normalizeNumber(source.losses),
    draws: normalizeNumber(source.draws),
  };
}

export function recordGameResult(stats, result) {
  const next = normalizeStats(stats);
  if (result === 'win') {
    next.currentStreak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
    next.wins += 1;
  } else if (result === 'loss') {
    next.currentStreak = 0;
    next.losses += 1;
  } else if (result === 'draw') {
    next.draws += 1;
  } else {
    throw new Error(`Unbekanntes Spielergebnis: ${result}`);
  }
  return next;
}

export function loadStats(storage) {
  try {
    return normalizeStats(JSON.parse(storage.getItem(STATS_STORAGE_KEY)));
  } catch {
    return normalizeStats(null);
  }
}

export function saveStats(storage, stats) {
  try {
    storage.setItem(STATS_STORAGE_KEY, JSON.stringify(normalizeStats(stats)));
  } catch {
    return false;
  }
  return true;
}

export function loadDifficulty(storage) {
  try {
    const value = storage.getItem(DIFFICULTY_STORAGE_KEY);
    return isDifficulty(value) ? value : DEFAULT_DIFFICULTY;
  } catch {
    return DEFAULT_DIFFICULTY;
  }
}

export function saveDifficulty(storage, difficulty) {
  try {
    storage.setItem(DIFFICULTY_STORAGE_KEY, difficulty);
  } catch {
    return false;
  }
  return true;
}
