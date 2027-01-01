import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIFFICULTY_STORAGE_KEY,
  STATS_STORAGE_KEY,
  loadDifficulty,
  loadStats,
  normalizeStats,
  recordGameResult,
  saveDifficulty,
  saveStats,
} from '../src/stats.js';

function createStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

test('Siege erhöhen die Serie und den Rekord', () => {
  let stats = normalizeStats(null);
  stats = recordGameResult(stats, 'win');
  stats = recordGameResult(stats, 'win');
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.wins, 2);

  stats = recordGameResult(stats, 'loss');
  assert.equal(stats.currentStreak, 0);
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.losses, 1);

  stats = recordGameResult(stats, 'win');
  assert.equal(stats.currentStreak, 1);
  assert.equal(stats.bestStreak, 2);
});

test('ein Unentschieden erhält die bestehende Siegesserie', () => {
  const stats = recordGameResult({ currentStreak: 3, bestStreak: 4 }, 'draw');
  assert.equal(stats.currentStreak, 3);
  assert.equal(stats.bestStreak, 4);
  assert.equal(stats.draws, 1);
});

test('Statistiken werden normalisiert und lokal gespeichert', () => {
  const storage = createStorage();
  const stats = normalizeStats({ currentStreak: 4, bestStreak: 2, wins: '3', losses: -2 });
  assert.deepEqual(stats, { currentStreak: 4, bestStreak: 4, wins: 3, losses: 0, draws: 0 });
  assert.equal(saveStats(storage, stats), true);
  assert.deepEqual(loadStats(storage), stats);
  assert.ok(storage.getItem(STATS_STORAGE_KEY));
});

test('defekte oder ungültige lokale Daten fallen sicher zurück', () => {
  const storage = createStorage();
  storage.setItem(STATS_STORAGE_KEY, '{kaputt');
  storage.setItem(DIFFICULTY_STORAGE_KEY, 'gibt-es-nicht');
  assert.deepEqual(loadStats(storage), normalizeStats(null));
  assert.equal(loadDifficulty(storage), 'mittel');
  assert.equal(saveDifficulty(storage, 'schwer'), true);
  assert.equal(loadDifficulty(storage), 'schwer');
});
