export const DIFFICULTY_LEVELS = Object.freeze([
  {
    id: 'sehr-einfach',
    label: 'Sehr einfach',
    shortLabel: 'Sehr leicht',
    description: 'Zufällige Züge – perfekt für die ersten Partien.',
  },
  {
    id: 'einfach',
    label: 'Einfach',
    shortLabel: 'Leicht',
    description: 'Lockere Züge mit gelegentlichen Fehlern.',
  },
  {
    id: 'mittel',
    label: 'Mittel',
    shortLabel: 'Mittel',
    description: 'Achtet auf Fortschritt und die Zielfelder.',
  },
  {
    id: 'schwer',
    label: 'Schwer',
    shortLabel: 'Schwer',
    description: 'Plant voraus und reagiert auf deine Züge.',
  },
  {
    id: 'sehr-schwer',
    label: 'Sehr schwer',
    shortLabel: 'Sehr schwer',
    description: 'Tiefere Suche mit starker Stellungsbewertung.',
  },
  {
    id: 'unmoeglich',
    label: 'Unmöglich',
    shortLabel: 'Unmöglich',
    description: 'Maximale Suche, kein Zufall und keine Gnade.',
  },
]);

export const DEFAULT_DIFFICULTY = 'mittel';

export function isDifficulty(value) {
  return DIFFICULTY_LEVELS.some((level) => level.id === value);
}

export function getDifficulty(value) {
  return DIFFICULTY_LEVELS.find((level) => level.id === value) ?? DIFFICULTY_LEVELS[2];
}
