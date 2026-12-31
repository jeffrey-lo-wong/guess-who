export interface CardItem {
  id: string;
  name: string;
  /** Optional compressed base64 data URL or external image URL */
  imageUrl?: string;
  /** Deterministic palette index for non-photo avatars */
  colorIndex?: number;
}

export interface Deck {
  id: string;
  name: string;
  cards: CardItem[];
  updatedAt: number;
  isStarter?: boolean;
}

export interface GameRules {
  /** If true, a wrong final guess immediately loses the round (classic). If false, play continues. */
  suddenDeathGuess: boolean;
  /** If true, both players get a random secret card automatically at game start. */
  autoAssignSecret: boolean;
  /** If true, players can toggle hiding eliminated cards or just flipping them down. */
  shuffleBoardPerPlayer: boolean;
}

export type ClueAnswer = 'yes' | 'no' | 'unsure' | 'note';

export interface ClueLogEntry {
  id: string;
  authorId: string;
  authorName: string;
  /** Who asked the question (display label) */
  askedBy: 'me' | 'partner' | 'note';
  /** Actual player role who asked, so both sides render consistently */
  askedByRole: 'host' | 'guest' | 'note';
  text: string;
  answer: ClueAnswer;
  timestamp: number;
  round: number;
}

export interface GuessRecord {
  id: string;
  guesserRole: 'host' | 'guest';
  guesserName: string;
  cardId: string;
  cardName: string;
  correct: boolean;
  timestamp: number;
}

export interface MatchRecord {
  id: string;
  round: number;
  deckName: string;
  winnerRole: 'host' | 'guest' | 'draw';
  winnerName: string;
  hostName: string;
  guestName: string;
  hostSecretName: string;
  guestSecretName: string;
  reason: 'correct_guess' | 'wrong_guess' | 'forfeit';
  cluesCount: number;
  guesses: GuessRecord[];
  startedAt: number;
  endedAt: number;
}

export type AppView = 'home' | 'decks' | 'lobby' | 'game' | 'sandbox';
export type PlayerRole = 'host' | 'guest';
export type GamePhase = 'lobby' | 'picking' | 'playing' | 'round_over';

export type ConnectionStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface PendingGuess {
  guesserRole: PlayerRole;
  guesserName: string;
  cardId: string;
  cardName: string;
  cardImageUrl?: string;
}

export interface RoundOutcome {
  winnerRole: PlayerRole;
  winnerName: string;
  reason: 'correct_guess' | 'wrong_guess' | 'forfeit';
  lastGuessCardName?: string;
  hostSecretId: string | null;
  guestSecretId: string | null;
  recordedAt: number;
}

/** Messages exchanged directly over PeerJS WebRTC DataConnection */
export type PeerMessage =
  | { type: 'PING'; ts: number }
  | { type: 'PONG'; ts: number }
  | { type: 'HELLO'; role: PlayerRole; name: string }
  | { type: 'RULES_UPDATE'; rules: GameRules }
  | {
      type: 'DECK_META';
      deckId: string;
      deckName: string;
      cards: Array<{ id: string; name: string; colorIndex?: number; hasImage: boolean }>;
      totalImages: number;
    }
  | {
      type: 'DECK_IMAGE';
      deckId: string;
      cardId: string;
      imageUrl: string;
    }
  | {
      type: 'DECK_SYNC_DONE';
      deckId: string;
    }
  | {
      type: 'GAME_START';
      round: number;
      rules: GameRules;
      autoHostSecretId?: string;
      autoGuestSecretId?: string;
      startedAt: number;
    }
  | {
      type: 'SECRET_READY';
      role: PlayerRole;
      ready: boolean;
    }
  | {
      type: 'REMAINING_COUNT';
      role: PlayerRole;
      remaining: number;
      total: number;
    }
  | {
      type: 'CLUE_ADD';
      entry: ClueLogEntry;
    }
  | {
      type: 'CLUE_DELETE';
      id: string;
    }
  | {
      type: 'GUESS_SUBMIT';
      guess: PendingGuess;
    }
  | {
      type: 'GUESS_RESULT';
      guesserRole: PlayerRole;
      cardId: string;
      cardName: string;
      correct: boolean;
      roundOver: boolean;
      responderSecretId?: string;
    }
  | {
      type: 'SECRET_REVEAL';
      role: PlayerRole;
      secretId: string;
    }
  | {
      type: 'ROUND_OVER_SYNC';
      outcome: RoundOutcome;
    }
  | {
      type: 'BACK_TO_LOBBY';
    }
  | {
      type: 'FORFEIT';
      role: PlayerRole;
    }
  | {
      type: 'SCORE_RESET';
    };
