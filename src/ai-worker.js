import { chooseAiMove } from './ai.js';

self.onmessage = (event) => {
  const { board, player, difficulty, requestId } = event.data;
  try {
    const move = chooseAiMove(board, player, difficulty);
    self.postMessage({ requestId, move });
  } catch (error) {
    self.postMessage({
      requestId,
      error: error instanceof Error ? error.message : 'Unbekannter KI-Fehler',
    });
  }
};
