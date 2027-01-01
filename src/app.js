import {
  AI,
  CELL_COUNT,
  HUMAN,
  PIECES_PER_PLAYER,
  applyMove,
  columnOf,
  coordinateLabel,
  countInTarget,
  createInitialBoard,
  getLegalMoves,
  hasWon,
  isInHomeCamp,
  rowOf,
} from './halma.js';
import { DIFFICULTY_LEVELS, getDifficulty, isDifficulty } from './difficulties.js';
import {
  loadDifficulty,
  loadStats,
  normalizeStats,
  recordGameResult,
  saveDifficulty,
  saveStats,
} from './stats.js';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => undefined };
  }
})();

const elements = {
  board: document.querySelector('#board'),
  statusText: document.querySelector('#status-text'),
  turnIndicator: document.querySelector('#turn-indicator'),
  thinkingBadge: document.querySelector('#thinking-badge'),
  humanProgress: document.querySelector('#human-progress'),
  aiProgress: document.querySelector('#ai-progress'),
  moveNumber: document.querySelector('#move-number'),
  lastMove: document.querySelector('#last-move'),
  cancelSelection: document.querySelector('#cancel-selection-button'),
  currentStreak: document.querySelector('#current-streak'),
  bestStreak: document.querySelector('#best-streak'),
  wins: document.querySelector('#wins-count'),
  losses: document.querySelector('#losses-count'),
  draws: document.querySelector('#draws-count'),
  goalCount: document.querySelector('#goal-count'),
  progressBar: document.querySelector('#human-progress-bar'),
  difficultyOptions: document.querySelector('#difficulty-options'),
  difficultyDescription: document.querySelector('#difficulty-description'),
  newGame: document.querySelector('#new-game-button'),
  rulesButton: document.querySelector('#rules-button'),
  rulesDialog: document.querySelector('#rules-dialog'),
  closeRules: document.querySelector('#close-rules-button'),
  resetStats: document.querySelector('#reset-stats-button'),
  resultDialog: document.querySelector('#result-dialog'),
  resultIcon: document.querySelector('#result-icon'),
  resultKicker: document.querySelector('#result-kicker'),
  resultTitle: document.querySelector('#result-title'),
  resultMessage: document.querySelector('#result-message'),
  resultStreak: document.querySelector('#result-streak'),
  resultBest: document.querySelector('#result-best'),
  newRecord: document.querySelector('#new-record'),
  rematch: document.querySelector('#rematch-button'),
  viewBoard: document.querySelector('#view-board-button'),
  gameTip: document.querySelector('#game-tip'),
  toast: document.querySelector('#toast'),
};

const TIPS = [
  'Nach einem Sprung darfst du weiterspringen. Du kannst aber auch nach jedem Sprung stoppen.',
  'Versuche, deine Steine als Kette zu führen. So öffnest du dir immer neue Sprungwege.',
  'Achte auf die letzten freien Felder im Zielcamp. Blockiere sie nicht mit eigenen Steinen.',
  'Ein weiter Sprung ist nicht immer der beste: Manchmal ist ein kleiner Schritt strategischer.',
  'Behalte auch das Ziel deines Gegners im Blick. Du kannst seine Sprungketten bewusst stören.',
];

const state = {
  board: createInitialBoard(),
  currentPlayer: HUMAN,
  legalMoves: [],
  selected: null,
  difficulty: loadDifficulty(storage),
  stats: loadStats(storage),
  status: 'playing',
  turn: 1,
  lastMove: null,
  aiThinking: false,
  worker: null,
  requestId: 0,
  aiStartedAt: 0,
  aiTimer: null,
  resultTimer: null,
  toastTimer: null,
  resultRecorded: false,
  focusAfterRender: null,
};

function isHumanInteractive() {
  return state.status === 'playing' && state.currentPlayer === HUMAN && !state.aiThinking;
}

function showToast(message) {
  clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.hidden = false;
  state.toastTimer = setTimeout(() => {
    elements.toast.hidden = true;
  }, 2800);
}

function renderDifficultyOptions() {
  const fragment = document.createDocumentFragment();
  for (const level of DIFFICULTY_LEVELS) {
    const label = document.createElement('label');
    label.className = 'difficulty-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'difficulty';
    input.value = level.id;
    input.checked = state.difficulty === level.id;
    input.addEventListener('change', () => setDifficulty(level.id));
    const text = document.createElement('span');
    text.textContent = level.label;
    label.append(input, text);
    fragment.append(label);
  }
  elements.difficultyOptions.replaceChildren(fragment);
  updateDifficultyDescription();
}

function syncDifficultyInputs() {
  for (const input of elements.difficultyOptions.querySelectorAll('input')) {
    input.checked = input.value === state.difficulty;
  }
  updateDifficultyDescription();
}

function updateDifficultyDescription() {
  elements.difficultyDescription.textContent = getDifficulty(state.difficulty).description;
}

function setDifficulty(difficulty) {
  if (!isDifficulty(difficulty)) {
    return;
  }
  const changed = state.difficulty !== difficulty;
  state.difficulty = difficulty;
  saveDifficulty(storage, difficulty);
  updateDifficultyDescription();
  if (changed && state.aiThinking) {
    showToast('Die neue Schwierigkeit gilt ab dem nächsten Gegnerzug.');
  }
}

function renderStats() {
  elements.currentStreak.textContent = state.stats.currentStreak;
  elements.bestStreak.textContent = state.stats.bestStreak;
  elements.wins.textContent = state.stats.wins;
  elements.losses.textContent = state.stats.losses;
  elements.draws.textContent = state.stats.draws;
}

function squareLabel(index, piece, selectable, target, selected) {
  const labels = [coordinateLabel(index)];
  if (piece === HUMAN) {
    labels.push('Dein Stein');
  } else if (piece === AI) {
    labels.push('Gegnerischer Stein');
  } else {
    labels.push('freies Feld');
  }
  if (isInHomeCamp(index, HUMAN)) {
    labels.push('dein Startcamp');
  }
  if (isInHomeCamp(index, AI)) {
    labels.push('gegnerisches Startcamp und dein Ziel');
  }
  if (selectable) {
    labels.push('auswählbar');
  }
  if (selected) {
    labels.push('ausgewählt');
  }
  if (target) {
    labels.push(target.jumps > 0 ? `legales Sprungziel mit ${target.jumps} Sprüngen` : 'legales Zielfeld');
  }
  return labels.join(', ');
}

function renderBoard() {
  const interactive = isHumanInteractive();
  const targets = new Map();
  if (interactive && state.selected !== null) {
    for (const move of state.legalMoves) {
      if (move.from === state.selected && !targets.has(move.to)) {
        targets.set(move.to, move);
      }
    }
  }

  const fragment = document.createDocumentFragment();
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const row = rowOf(index);
    const column = columnOf(index);
    const piece = state.board[index];
    const selectable = interactive && piece === HUMAN;
    const target = interactive ? targets.get(index) : null;
    const selected = state.selected === index;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    button.className = `square ${(row + column) % 2 === 0 ? 'light' : 'dark'}`;
    button.tabIndex = selectable || target || selected ? 0 : -1;
    button.disabled = !interactive;

    if (isInHomeCamp(index, HUMAN)) {
      button.classList.add('camp-human');
    }
    if (isInHomeCamp(index, AI)) {
      button.classList.add('camp-ai');
    }
    if (selectable) {
      button.classList.add('selectable');
    }
    if (target) {
      button.classList.add('legal');
      if (target.jumps > 0) {
        button.classList.add('jump');
      }
    }
    if (selected) {
      button.classList.add('selected');
      button.setAttribute('aria-pressed', 'true');
    } else if (selectable) {
      button.setAttribute('aria-pressed', 'false');
    }
    if (state.lastMove?.to === index) {
      button.classList.add('last-move');
    }
    if (state.lastMove?.from === index) {
      button.classList.add('last-from');
    }

    if (piece) {
      const pieceElement = document.createElement('span');
      pieceElement.className = `piece${piece === AI ? ' ai-piece' : ''}`;
      pieceElement.setAttribute('aria-hidden', 'true');
      button.append(pieceElement);
    }

    button.setAttribute('aria-label', squareLabel(index, piece, selectable, target, selected));
    fragment.append(button);
  }
  elements.board.replaceChildren(fragment);
  elements.board.classList.toggle('is-locked', !interactive);

  if (state.focusAfterRender !== null) {
    const focusIndex = state.focusAfterRender;
    state.focusAfterRender = null;
    requestAnimationFrame(() => {
      const button = elements.board.querySelector(`[data-index="${focusIndex}"]`);
      if (button && !button.disabled) {
        button.focus({ preventScroll: true });
      }
    });
  }
}

function renderStatus() {
  const humanCount = countInTarget(state.board, HUMAN);
  const aiCount = countInTarget(state.board, AI);
  let status = 'Du bist am Zug';

  if (state.status === 'win') {
    status = 'Du hast gewonnen!';
  } else if (state.status === 'loss') {
    status = 'Der Gegner hat gewonnen';
  } else if (state.status === 'draw') {
    status = 'Partie endet remis';
  } else if (state.aiThinking || state.currentPlayer === AI) {
    status = 'Gegner ist am Zug';
  } else if (state.selected !== null) {
    status = 'Wähle ein Zielfeld';
  }

  elements.statusText.textContent = status;
  elements.turnIndicator.classList.toggle('ai-turn', state.currentPlayer === AI && state.status === 'playing');
  elements.turnIndicator.classList.toggle('active', state.aiThinking);
  elements.thinkingBadge.hidden = !state.aiThinking;
  elements.humanProgress.textContent = `${humanCount} / ${PIECES_PER_PLAYER} im Ziel`;
  elements.aiProgress.textContent = `${aiCount} / ${PIECES_PER_PLAYER} im Ziel`;
  elements.goalCount.innerHTML = `${humanCount}<span>/${PIECES_PER_PLAYER}</span>`;
  elements.progressBar.style.width = `${(humanCount / PIECES_PER_PLAYER) * 100}%`;
  elements.moveNumber.textContent = `Zug ${state.turn}`;
  elements.cancelSelection.hidden = !isHumanInteractive() || state.selected === null;

  if (state.lastMove) {
    const actor = state.lastMove.player === HUMAN ? 'Du' : 'Gegner';
    const jumpText = state.lastMove.jumps > 0 ? ` · ${state.lastMove.jumps} ${state.lastMove.jumps === 1 ? 'Sprung' : 'Sprünge'}` : '';
    elements.lastMove.textContent = `${actor}: ${coordinateLabel(state.lastMove.from)} → ${coordinateLabel(state.lastMove.to)}${jumpText}`;
  } else {
    elements.lastMove.textContent = 'Wähle einen deiner türkisen Steine.';
  }

  if (state.selected !== null && isHumanInteractive()) {
    elements.gameTip.textContent = 'Punkte zeigen normale Züge. Ringe zeigen Sprungziele – bei Ringen sind auch Mehrfachsprünge möglich.';
  } else {
    elements.gameTip.textContent = TIPS[(state.turn - 1) % TIPS.length];
  }
}

function renderAll() {
  renderBoard();
  renderStatus();
  renderStats();
  syncDifficultyInputs();
}

function startNewGame() {
  clearTimeout(state.aiTimer);
  clearTimeout(state.resultTimer);
  state.requestId += 1;
  if (state.worker) {
    state.worker.terminate();
    state.worker = null;
  }
  if (elements.resultDialog.open) {
    elements.resultDialog.close();
  }

  state.board = createInitialBoard();
  state.currentPlayer = HUMAN;
  state.legalMoves = getLegalMoves(state.board, HUMAN);
  state.selected = null;
  state.status = 'playing';
  state.turn = 1;
  state.lastMove = null;
  state.aiThinking = false;
  state.resultRecorded = false;
  state.focusAfterRender = null;
  renderAll();
}

function performHumanMove(move) {
  state.board = applyMove(state.board, move);
  state.lastMove = { ...move, player: HUMAN };
  state.selected = null;
  state.legalMoves = [];

  if (hasWon(state.board, HUMAN)) {
    finishGame('win');
    return;
  }

  state.currentPlayer = AI;
  requestAiMove();
}

function handleBoardClick(event) {
  const button = event.target.closest('button[data-index]');
  if (!button || !elements.board.contains(button) || !isHumanInteractive()) {
    return;
  }

  const index = Number(button.dataset.index);
  const keyboard = event.detail === 0;
  const move = state.selected === null
    ? null
    : state.legalMoves.find((candidate) => candidate.from === state.selected && candidate.to === index);

  if (move) {
    state.focusAfterRender = keyboard ? index : null;
    performHumanMove(move);
    return;
  }

  if (state.board[index] === HUMAN) {
    state.selected = state.selected === index ? null : index;
  } else {
    state.selected = null;
  }
  state.focusAfterRender = keyboard ? index : null;
  renderAll();
}

function ensureWorker() {
  if (state.worker) {
    return state.worker;
  }
  const worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (event) => handleAiResponse(event.data);
  worker.onerror = () => {
    if (state.status === 'playing' && state.currentPlayer === AI) {
      finishGame('draw', 'Der Computerzug konnte nicht berechnet werden. Starte einfach eine neue Partie.');
    }
  };
  state.worker = worker;
  return worker;
}

function requestAiMove() {
  state.aiThinking = true;
  state.aiStartedAt = Date.now();
  const requestId = ++state.requestId;
  renderAll();

  try {
    ensureWorker().postMessage({
      board: state.board.slice(),
      player: AI,
      difficulty: state.difficulty,
      requestId,
    });
  } catch {
    finishGame('draw', 'Der Computerzug konnte nicht gestartet werden. Starte einfach eine neue Partie.');
  }
}

function handleAiResponse({ requestId, move, error }) {
  if (
    requestId !== state.requestId ||
    state.status !== 'playing' ||
    state.currentPlayer !== AI
  ) {
    return;
  }
  if (error) {
    finishGame('draw', `Der Computerzug konnte nicht berechnet werden: ${error}`);
    return;
  }

  const delay = Math.max(0, 350 - (Date.now() - state.aiStartedAt));
  state.aiTimer = setTimeout(() => applyAiMove(move, requestId), delay);
}

function applyAiMove(move, requestId) {
  if (
    requestId !== state.requestId ||
    state.status !== 'playing' ||
    state.currentPlayer !== AI
  ) {
    return;
  }

  const legalMove = move
    ? getLegalMoves(state.board, AI).find((candidate) => candidate.from === move.from && candidate.to === move.to)
    : null;
  if (!legalMove) {
    finishGame('draw', 'Kein Spieler kann einen legalen Zug ausführen.');
    return;
  }

  state.board = applyMove(state.board, legalMove);
  state.lastMove = { ...legalMove, player: AI };
  state.aiThinking = false;

  if (hasWon(state.board, AI)) {
    finishGame('loss');
    return;
  }

  state.currentPlayer = HUMAN;
  state.turn += 1;
  state.legalMoves = getLegalMoves(state.board, HUMAN);
  if (state.legalMoves.length === 0) {
    finishGame('draw', 'Du hast keinen legalen Zug mehr. Die Partie endet remis.');
    return;
  }
  renderAll();
}

function resultContent(result, customMessage) {
  if (result === 'win') {
    return {
      kicker: 'Sieg für dich',
      title: 'Stark gespielt!',
      message: customMessage ?? `Alle 19 Steine sind im Ziel. Deine aktuelle Siegesserie beträgt ${state.stats.currentStreak}.`,
      icon: '★',
    };
  }
  if (result === 'loss') {
    return {
      kicker: 'Niederlage',
      title: 'Der Gegner war schneller.',
      message: customMessage ?? 'Der Computer hat sein Ziel zuerst erreicht. Deine Serie wurde zurückgesetzt – die Revanche wartet schon.',
      icon: '↻',
    };
  }
  return {
    kicker: 'Partie beendet',
    title: 'Unentschieden.',
    message: customMessage ?? 'Keiner der beiden Spieler kann einen legalen Zug ausführen. Deine Siegesserie bleibt bestehen.',
    icon: '＝',
  };
}

function finishGame(result, customMessage) {
  clearTimeout(state.aiTimer);
  clearTimeout(state.resultTimer);
  state.requestId += 1;
  state.aiThinking = false;
  state.status = result;
  state.selected = null;
  state.legalMoves = [];

  if (state.worker) {
    state.worker.terminate();
    state.worker = null;
  }

  const previousBest = state.stats.bestStreak;
  if (!state.resultRecorded) {
    state.stats = recordGameResult(state.stats, result);
    saveStats(storage, state.stats);
    state.resultRecorded = true;
  }
  const newRecord = result === 'win' && state.stats.bestStreak > previousBest;
  renderAll();

  const content = resultContent(result, customMessage);
  elements.resultDialog.classList.remove('win', 'loss', 'draw');
  elements.resultDialog.classList.add(result);
  elements.resultKicker.textContent = content.kicker;
  elements.resultTitle.textContent = content.title;
  elements.resultMessage.textContent = content.message;
  elements.resultIcon.textContent = content.icon;
  elements.resultStreak.textContent = state.stats.currentStreak;
  elements.resultBest.textContent = state.stats.bestStreak;
  elements.newRecord.hidden = !newRecord;

  state.resultTimer = setTimeout(() => {
    if (state.status === result && !elements.resultDialog.open) {
      elements.resultDialog.showModal();
    }
  }, 450);
}

function closeOnBackdrop(dialog, event) {
  if (event.target !== dialog) {
    return;
  }
  const rect = dialog.getBoundingClientRect();
  const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  if (!inside) {
    dialog.close();
  }
}

function handleBoardKeys(event) {
  const button = event.target.closest('button[data-index]');
  if (!button) {
    return;
  }
  const directions = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const direction = directions[event.key];
  if (!direction) {
    return;
  }
  event.preventDefault();
  const index = Number(button.dataset.index);
  const row = Math.max(0, Math.min(15, rowOf(index) + direction[0]));
  const column = Math.max(0, Math.min(15, columnOf(index) + direction[1]));
  const next = elements.board.querySelector(`[data-index="${row * 16 + column}"]`);
  if (next) {
    next.tabIndex = 0;
    next.focus();
  }
}

elements.board.addEventListener('click', handleBoardClick);
elements.board.addEventListener('keydown', handleBoardKeys);
elements.newGame.addEventListener('click', startNewGame);
elements.rematch.addEventListener('click', startNewGame);
elements.viewBoard.addEventListener('click', () => elements.resultDialog.close());
elements.cancelSelection.addEventListener('click', () => {
  state.selected = null;
  renderAll();
});
elements.rulesButton.addEventListener('click', () => elements.rulesDialog.showModal());
elements.closeRules.addEventListener('click', () => elements.rulesDialog.close());
elements.rulesDialog.addEventListener('click', (event) => closeOnBackdrop(elements.rulesDialog, event));
elements.resultDialog.addEventListener('click', (event) => closeOnBackdrop(elements.resultDialog, event));
elements.resetStats.addEventListener('click', () => {
  if (!window.confirm('Möchtest du Siegesserie, Rekord und die gesamte Bilanz wirklich zurücksetzen?')) {
    return;
  }
  state.stats = normalizeStats(null);
  saveStats(storage, state.stats);
  renderStats();
  showToast('Deine lokale Statistik wurde zurückgesetzt.');
});

renderDifficultyOptions();
startNewGame();
