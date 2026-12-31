import type { Deck, GameRules, MatchRecord } from '../types';
import { createStarterDeck } from '../data/starterDeck';

const KEYS = {
  decks: 'whosthat.decks.v1',
  selectedDeckId: 'whosthat.selectedDeckId.v1',
  playerName: 'whosthat.playerName.v1',
  history: 'whosthat.history.v1',
  soundEnabled: 'whosthat.soundEnabled.v1',
  rules: 'whosthat.rules.v1',
} as const;

export const DEFAULT_RULES: GameRules = {
  suddenDeathGuess: true,
  autoAssignSecret: false,
  shuffleBoardPerPlayer: true,
};

export function loadDecks(): Deck[] {
  try {
    const raw = localStorage.getItem(KEYS.decks);
    if (!raw) return [createStarterDeck()];
    const parsed = JSON.parse(raw) as Deck[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createStarterDeck()];
    }
    return parsed;
  } catch {
    return [createStarterDeck()];
  }
}

export function saveDecks(decks: Deck[]): boolean {
  try {
    localStorage.setItem(KEYS.decks, JSON.stringify(decks));
    return true;
  } catch {
    // Likely quota exceeded with many large photos
    return false;
  }
}

export function loadSelectedDeckId(): string | null {
  try {
    return localStorage.getItem(KEYS.selectedDeckId);
  } catch {
    return null;
  }
}

export function saveSelectedDeckId(id: string): void {
  try {
    localStorage.setItem(KEYS.selectedDeckId, id);
  } catch {
    // ignore
  }
}

export function loadPlayerName(): string {
  try {
    return localStorage.getItem(KEYS.playerName) || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(KEYS.playerName, name);
  } catch {
    // ignore
  }
}

export function loadHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MatchRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(history: MatchRecord[]): void {
  try {
    // Keep last 100 rounds
    localStorage.setItem(KEYS.history, JSON.stringify(history.slice(0, 100)));
  } catch {
    // ignore
  }
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(KEYS.soundEnabled);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEYS.soundEnabled, String(enabled));
  } catch {
    // ignore
  }
}

export function loadRules(): GameRules {
  try {
    const raw = localStorage.getItem(KEYS.rules);
    if (!raw) return { ...DEFAULT_RULES };
    return { ...DEFAULT_RULES, ...(JSON.parse(raw) as Partial<GameRules>) };
  } catch {
    return { ...DEFAULT_RULES };
  }
}

export function saveRules(rules: GameRules): void {
  try {
    localStorage.setItem(KEYS.rules, JSON.stringify(rules));
  } catch {
    // ignore
  }
}

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
