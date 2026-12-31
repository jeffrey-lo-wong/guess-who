import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppView,
  CardItem,
  ClueAnswer,
  ClueLogEntry,
  Deck,
  GamePhase,
  GameRules,
  GuessRecord,
  MatchRecord,
  PeerMessage,
  PendingGuess,
  PlayerRole,
  RoundOutcome,
} from './types';
import { shuffleArray } from './utils/avatars';
import { clearRoomCodeFromUrl, getRoomCodeFromUrl } from './utils/roomCode';
import { soundFX } from './utils/sound';
import {
  loadDecks,
  loadHistory,
  loadPlayerName,
  loadRules,
  loadSelectedDeckId,
  loadSoundEnabled,
  makeId,
  saveDecks,
  saveHistory,
  savePlayerName,
  saveRules,
  saveSelectedDeckId,
  saveSoundEnabled,
} from './utils/storage';
import { usePeerGame } from './hooks/usePeerGame';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { DeckManager } from './components/DeckManager';
import { LobbyView } from './components/LobbyView';
import { GameView } from './components/GameView';
import {
  ConfirmGuessModal,
  IncomingGuessModal,
  RoundOverModal,
} from './components/GuessModal';

export default function App() {
  // Persisted state
  const [decks, setDecks] = useState<Deck[]>(() => loadDecks());
  const [selectedDeckId, setSelectedDeckId] = useState<string>(() => {
    const saved = loadSelectedDeckId();
    const loaded = loadDecks();
    return loaded.some((d) => d.id === saved) ? saved! : loaded[0].id;
  });
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName());
  const [history, setHistory] = useState<MatchRecord[]>(() => loadHistory());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    const enabled = loadSoundEnabled();
    soundFX.enabled = enabled;
    return enabled;
  });
  const [rules, setRules] = useState<GameRules>(() => loadRules());

  // Navigation & room state
  const [view, setView] = useState<AppView>('home');
  const [returnToLobbyAfterDecks, setReturnToLobbyAfterDecks] = useState(false);
  const [initialJoinCode] = useState<string | null>(() => getRoomCodeFromUrl());
  const [partnerName, setPartnerName] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  // Synced deck for guest
  const [remoteDeck, setRemoteDeck] = useState<Deck>({
    id: 'remote-empty',
    name: 'Host Deck',
    cards: [],
    updatedAt: 0,
  });

  // Game state
  const [phase, setPhase] = useState<GamePhase>('lobby');
  const [round, setRound] = useState(0);
  const [roundStartedAt, setRoundStartedAt] = useState<number>(Date.now());
  const [orderedCards, setOrderedCards] = useState<CardItem[]>([]);
  const [mySecretId, setMySecretId] = useState<string | null>(null);
  const [partnerSecretId, setPartnerSecretId] = useState<string | null>(null);
  const [partnerReady, setPartnerReady] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Set<string>>(() => new Set());
  const [partnerRemaining, setPartnerRemaining] = useState(0);
  const [clues, setClues] = useState<ClueLogEntry[]>([]);
  const [guesses, setGuesses] = useState<GuessRecord[]>([]);
  const [hostWins, setHostWins] = useState(0);
  const [guestWins, setGuestWins] = useState(0);

  // Guess modals & round outcome
  const [confirmGuessCard, setConfirmGuessCard] = useState<CardItem | null>(null);
  const [incomingGuess, setIncomingGuess] = useState<PendingGuess | null>(null);
  const [waitingForGuessResult, setWaitingForGuessResult] = useState(false);
  const [outcome, setOutcome] = useState<RoundOutcome | null>(null);

  const flash = useCallback((msg: string, ms = 2600) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, ms);
  }, []);

  const hostActiveDeck = useMemo(
    () => decks.find((d) => d.id === selectedDeckId) ?? decks[0],
    [decks, selectedDeckId]
  );

  // Latest state refs for peer message handler
  const stateRef = useRef({
    role: null as PlayerRole | null,
    playerName,
    partnerName,
    hostActiveDeck,
    remoteDeck,
    rules,
    round,
    roundStartedAt,
    mySecretId,
    partnerSecretId,
    clues,
    guesses,
    phase,
  });

  const recordedOutcomeRef = useRef<number | null>(null);

  const recordMatch = useCallback(
    (finalOutcome: RoundOutcome, hostSecretId: string | null, guestSecretId: string | null) => {
      if (recordedOutcomeRef.current === finalOutcome.recordedAt) return;
      recordedOutcomeRef.current = finalOutcome.recordedAt;

      const s = stateRef.current;
      const myRole = s.role ?? 'host';
      const deck = myRole === 'host' ? s.hostActiveDeck : s.remoteDeck;
      const lookupName = (id: string | null) =>
        id ? deck.cards.find((c) => c.id === id)?.name ?? 'Unknown' : 'Unknown';

      const hostName = myRole === 'host' ? s.playerName || 'Host' : s.partnerName || 'Host';
      const guestName = myRole === 'guest' ? s.playerName || 'Guest' : s.partnerName || 'Guest';

      const record: MatchRecord = {
        id: makeId('match'),
        round: s.round || 1,
        deckName: deck.name,
        winnerRole: finalOutcome.winnerRole,
        winnerName: finalOutcome.winnerName,
        hostName,
        guestName,
        hostSecretName: lookupName(hostSecretId),
        guestSecretName: lookupName(guestSecretId),
        reason: finalOutcome.reason,
        cluesCount: s.clues.filter((c) => c.round === s.round).length,
        guesses: s.guesses,
        startedAt: s.roundStartedAt,
        endedAt: finalOutcome.recordedAt,
      };

      setHistory((prev) => {
        const next = [record, ...prev];
        saveHistory(next);
        return next;
      });

      if (finalOutcome.winnerRole === 'host') setHostWins((w) => w + 1);
      if (finalOutcome.winnerRole === 'guest') setGuestWins((w) => w + 1);
    },
    []
  );

  // Refs to peer actions filled after hook init
  const sendRef = useRef<(msg: PeerMessage) => boolean>(() => false);
  const sendDeckRef = useRef<(deck: Deck) => Promise<void>>(async () => {});

  const beginRoundLocal = useCallback(
    (
      nextRound: number,
      nextRules: GameRules,
      deckCards: CardItem[],
      autoSecretId?: string,
      startedAt = Date.now()
    ) => {
      const cards = nextRules.shuffleBoardPerPlayer ? shuffleArray(deckCards) : [...deckCards];
      setRound(nextRound);
      setRoundStartedAt(startedAt);
      setOrderedCards(cards);
      setFlippedIds(new Set());
      setPartnerRemaining(cards.length);
      setPartnerSecretId(null);
      setGuesses([]);
      setOutcome(null);
      setConfirmGuessCard(null);
      setIncomingGuess(null);
      setWaitingForGuessResult(false);
      recordedOutcomeRef.current = null;

      if (autoSecretId) {
        setMySecretId(autoSecretId);
        setPartnerReady(true);
        setPhase('playing');
      } else {
        setMySecretId(null);
        setPartnerReady(false);
        setPhase('picking');
      }
      setView('game');
      soundFX.pop();
    },
    []
  );

  const handlePeerMessage = useCallback(
    (msg: PeerMessage) => {
      const s = stateRef.current;
      const myRole = s.role ?? 'host';

      switch (msg.type) {
        case 'HELLO': {
          setPartnerName(msg.name || (msg.role === 'host' ? 'Host' : 'Guest'));
          if (myRole === 'host') {
            sendRef.current({ type: 'RULES_UPDATE', rules: s.rules });
            sendDeckRef.current(s.hostActiveDeck);
          }
          break;
        }
        case 'RULES_UPDATE': {
          setRules(msg.rules);
          break;
        }
        case 'DECK_META': {
          setRemoteDeck({
            id: msg.deckId,
            name: msg.deckName,
            updatedAt: Date.now(),
            cards: msg.cards.map((c) => ({
              id: c.id,
              name: c.name,
              colorIndex: c.colorIndex,
            })),
          });
          break;
        }
        case 'DECK_IMAGE': {
          setRemoteDeck((prev) => {
            if (prev.id !== msg.deckId) return prev;
            return {
              ...prev,
              cards: prev.cards.map((c) =>
                c.id === msg.cardId ? { ...c, imageUrl: msg.imageUrl } : c
              ),
            };
          });
          setOrderedCards((prev) =>
            prev.map((c) => (c.id === msg.cardId ? { ...c, imageUrl: msg.imageUrl } : c))
          );
          break;
        }
        case 'DECK_SYNC_DONE': {
          flash('Deck synced!');
          break;
        }
        case 'GAME_START': {
          setRules(msg.rules);
          const autoId = myRole === 'guest' ? msg.autoGuestSecretId : msg.autoHostSecretId;
          beginRoundLocal(msg.round, msg.rules, stateRef.current.remoteDeck.cards, autoId, msg.startedAt);
          break;
        }
        case 'SECRET_READY': {
          if (msg.role !== myRole) {
            setPartnerReady(msg.ready);
            if (msg.ready && stateRef.current.mySecretId) {
              setPhase('playing');
              soundFX.pop();
            }
          }
          break;
        }
        case 'REMAINING_COUNT': {
          if (msg.role !== myRole) {
            setPartnerRemaining(msg.remaining);
          }
          break;
        }
        case 'CLUE_ADD': {
          setClues((prev) => (prev.some((e) => e.id === msg.entry.id) ? prev : [msg.entry, ...prev]));
          break;
        }
        case 'CLUE_DELETE': {
          setClues((prev) => prev.filter((e) => e.id !== msg.id));
          break;
        }
        case 'GUESS_SUBMIT': {
          setIncomingGuess(msg.guess);
          soundFX.pop();
          break;
        }
        case 'GUESS_RESULT': {
          setWaitingForGuessResult(false);
          setGuesses((prev) => [
            ...prev,
            {
              id: makeId('guess'),
              guesserRole: msg.guesserRole,
              guesserName:
                msg.guesserRole === myRole
                  ? s.playerName || (myRole === 'host' ? 'Host' : 'Guest')
                  : s.partnerName || 'Partner',
              cardId: msg.cardId,
              cardName: msg.cardName,
              correct: msg.correct,
              timestamp: Date.now(),
            },
          ]);

          if (msg.responderSecretId) {
            setPartnerSecretId(msg.responderSecretId);
          }

          if (!msg.correct && !msg.roundOver) {
            if (msg.guesserRole === myRole) {
              // Flip the wrongly guessed card down locally
              setFlippedIds((prev) => {
                const next = new Set(prev);
                next.add(msg.cardId);
                return next;
              });
              soundFX.lose();
              flash(`Nope! It’s not ${msg.cardName}. Keep guessing!`, 3200);
            } else {
              flash(`${s.partnerName || 'Partner'} guessed ${msg.cardName} — wrong!`, 3000);
            }
          }
          break;
        }
        case 'SECRET_REVEAL': {
          if (msg.role !== myRole) {
            setPartnerSecretId(msg.secretId);
            const deck = myRole === 'host' ? s.hostActiveDeck : s.remoteDeck;
            const revealedName = deck.cards.find((c) => c.id === msg.secretId)?.name;
            if (revealedName) {
              setHistory((prev) => {
                if (prev.length === 0 || prev[0].round !== s.round) return prev;
                const updated = [...prev];
                updated[0] =
                  msg.role === 'host'
                    ? { ...updated[0], hostSecretName: revealedName }
                    : { ...updated[0], guestSecretName: revealedName };
                saveHistory(updated);
                return updated;
              });
            }
          }
          break;
        }
        case 'ROUND_OVER_SYNC': {
          setOutcome(msg.outcome);
          setPhase('round_over');
          setIncomingGuess(null);
          setWaitingForGuessResult(false);
          if (msg.outcome.winnerRole === myRole) {
            soundFX.win();
          } else {
            soundFX.lose();
          }
          recordMatch(msg.outcome, msg.outcome.hostSecretId, msg.outcome.guestSecretId);
          break;
        }
        case 'BACK_TO_LOBBY': {
          setPhase('lobby');
          setView('lobby');
          setOutcome(null);
          setIncomingGuess(null);
          setConfirmGuessCard(null);
          setWaitingForGuessResult(false);
          break;
        }
        case 'FORFEIT': {
          const winnerRole: PlayerRole = msg.role === 'host' ? 'guest' : 'host';
          const winnerName =
            winnerRole === myRole
              ? s.playerName || (myRole === 'host' ? 'Host' : 'Guest')
              : s.partnerName || (winnerRole === 'host' ? 'Host' : 'Guest');
          if (s.mySecretId) {
            sendRef.current({ type: 'SECRET_REVEAL', role: myRole, secretId: s.mySecretId });
          }
          const finalOutcome: RoundOutcome = {
            winnerRole,
            winnerName,
            reason: 'forfeit',
            hostSecretId: myRole === 'host' ? s.mySecretId : s.partnerSecretId,
            guestSecretId: myRole === 'guest' ? s.mySecretId : s.partnerSecretId,
            recordedAt: Date.now(),
          };
          setOutcome(finalOutcome);
          setPhase('round_over');
          soundFX.win();
          recordMatch(finalOutcome, finalOutcome.hostSecretId, finalOutcome.guestSecretId);
          break;
        }
        case 'SCORE_RESET': {
          setHostWins(0);
          setGuestWins(0);
          break;
        }
      }
    },
    [beginRoundLocal, flash, recordMatch]
  );

  const handlePeerConnected = useCallback(
    (myRole: PlayerRole) => {
      const name = stateRef.current.playerName.trim() || (myRole === 'host' ? 'Host' : 'Guest');
      sendRef.current({ type: 'HELLO', role: myRole, name });
      flash('Partner connected!');
    },
    [flash]
  );

  const handlePeerDisconnected = useCallback(() => {
    flash('Partner disconnected. Waiting to reconnect…', 3500);
  }, [flash]);

  const peer = usePeerGame({
    onMessage: handlePeerMessage,
    onPeerConnected: handlePeerConnected,
    onPeerDisconnected: handlePeerDisconnected,
  });

  // Keep refs updated
  sendRef.current = peer.send;
  sendDeckRef.current = peer.sendDeck;
  stateRef.current = {
    role: peer.role,
    playerName,
    partnerName,
    hostActiveDeck,
    remoteDeck,
    rules,
    round,
    roundStartedAt,
    mySecretId,
    partnerSecretId,
    clues,
    guesses,
    phase,
  };

  // Warn before accidentally closing an active online room
  useEffect(() => {
    if (view !== 'lobby' && view !== 'game') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [view]);

  // Keep displayed deck in sync
  const activeDeck = peer.role === 'guest' ? remoteDeck : hostActiveDeck;

  // Persist decks
  const handleSaveDecks = (next: Deck[]) => {
    setDecks(next);
    const ok = saveDecks(next);
    if (!ok) {
      flash('Storage nearly full — try removing a few large photos.', 3500);
    }
    if (peer.role === 'host' && peer.status === 'connected') {
      const updated = next.find((d) => d.id === selectedDeckId) ?? next[0];
      if (updated) peer.sendDeck(updated);
    }
  };

  const handleSelectDeck = (id: string) => {
    setSelectedDeckId(id);
    saveSelectedDeckId(id);
    if (peer.role === 'host' && peer.status === 'connected') {
      const next = decks.find((d) => d.id === id);
      if (next) peer.sendDeck(next);
    }
  };

  const handleChangePlayerName = (name: string) => {
    setPlayerName(name);
    savePlayerName(name);
    if (peer.role && peer.status === 'connected') {
      peer.send({
        type: 'HELLO',
        role: peer.role,
        name: name.trim() || (peer.role === 'host' ? 'Host' : 'Guest'),
      });
    }
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundFX.enabled = next;
      saveSoundEnabled(next);
      return next;
    });
  };

  const handleUpdateRules = (next: GameRules) => {
    setRules(next);
    saveRules(next);
    if (peer.role === 'host' && peer.status === 'connected') {
      peer.send({ type: 'RULES_UPDATE', rules: next });
    }
  };

  // Actions
  const handleCreateRoom = () => {
    if (hostActiveDeck.cards.length < 2) {
      flash('Add at least 2 names to your deck first.');
      setView('decks');
      return;
    }
    setPartnerName('');
    setHostWins(0);
    setGuestWins(0);
    setRound(0);
    setClues([]);
    setOutcome(null);
    setPhase('lobby');
    peer.createRoom();
    setView('lobby');
  };

  const handleJoinRoom = (code: string) => {
    setPartnerName('');
    setHostWins(0);
    setGuestWins(0);
    setRound(0);
    setClues([]);
    setOutcome(null);
    setPhase('lobby');
    setRemoteDeck({ id: 'remote-empty', name: 'Host Deck', cards: [], updatedAt: 0 });
    peer.joinRoom(code);
    setView('lobby');
    clearRoomCodeFromUrl();
  };

  const handleLeave = () => {
    peer.leaveRoom();
    setView('home');
    setPhase('lobby');
    setOutcome(null);
    setIncomingGuess(null);
    setConfirmGuessCard(null);
    setWaitingForGuessResult(false);
    setPartnerName('');
    setReturnToLobbyAfterDecks(false);
    clearRoomCodeFromUrl();
  };

  const handleStartGame = () => {
    if (peer.role !== 'host' || peer.status !== 'connected') return;
    if (hostActiveDeck.cards.length < 2) {
      flash('Add at least 2 names before starting.');
      return;
    }

    const nextRound = round + 1;
    const startedAt = Date.now();
    let autoHostSecretId: string | undefined;
    let autoGuestSecretId: string | undefined;

    if (rules.autoAssignSecret) {
      const pool = hostActiveDeck.cards;
      autoHostSecretId = pool[Math.floor(Math.random() * pool.length)].id;
      autoGuestSecretId = pool[Math.floor(Math.random() * pool.length)].id;
    }

    peer.send({
      type: 'GAME_START',
      round: nextRound,
      rules,
      autoHostSecretId,
      autoGuestSecretId,
      startedAt,
    });

    beginRoundLocal(nextRound, rules, hostActiveDeck.cards, autoHostSecretId, startedAt);
  };

  const handlePickSecret = (cardId: string) => {
    setMySecretId(cardId);
    soundFX.pop();
    if (view === 'sandbox') {
      setPhase('playing');
      return;
    }
    if (peer.role) {
      peer.send({ type: 'SECRET_READY', role: peer.role, ready: true });
      if (partnerReady) {
        setPhase('playing');
      }
    }
  };

  const handleRandomSecret = () => {
    if (orderedCards.length === 0) return;
    const pick = orderedCards[Math.floor(Math.random() * orderedCards.length)];
    handlePickSecret(pick.id);
  };

  const handleToggleFlip = (cardId: string) => {
    setFlippedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
        soundFX.flipUp();
      } else {
        next.add(cardId);
        soundFX.flipDown();
      }
      if (view !== 'sandbox' && peer.role) {
        peer.send({
          type: 'REMAINING_COUNT',
          role: peer.role,
          remaining: orderedCards.length - next.size,
          total: orderedCards.length,
        });
      }
      return next;
    });
  };

  const handleResetFlips = () => {
    setFlippedIds(new Set());
    soundFX.flipUp();
    if (view !== 'sandbox' && peer.role) {
      peer.send({
        type: 'REMAINING_COUNT',
        role: peer.role,
        remaining: orderedCards.length,
        total: orderedCards.length,
      });
    }
  };

  const handleAddClue = (text: string, answer: ClueAnswer, askedBy: 'me' | 'partner' | 'note') => {
    const myRole: PlayerRole = peer.role ?? 'host';
    const partnerRole: PlayerRole = myRole === 'host' ? 'guest' : 'host';
    const entry: ClueLogEntry = {
      id: makeId('clue'),
      authorId: myRole,
      authorName: playerName || (myRole === 'host' ? 'Host' : 'Guest'),
      askedBy,
      askedByRole: askedBy === 'note' ? 'note' : askedBy === 'me' ? myRole : partnerRole,
      text,
      answer,
      timestamp: Date.now(),
      round: view === 'sandbox' ? 1 : round,
    };
    setClues((prev) => [entry, ...prev]);
    if (view !== 'sandbox') {
      peer.send({ type: 'CLUE_ADD', entry });
    }
  };

  const handleDeleteClue = (id: string) => {
    setClues((prev) => prev.filter((e) => e.id !== id));
    if (view !== 'sandbox') {
      peer.send({ type: 'CLUE_DELETE', id });
    }
  };

  const handleConfirmGuess = () => {
    if (!confirmGuessCard || !peer.role) return;
    const guess: PendingGuess = {
      guesserRole: peer.role,
      guesserName: playerName || (peer.role === 'host' ? 'Host' : 'Guest'),
      cardId: confirmGuessCard.id,
      cardName: confirmGuessCard.name,
      cardImageUrl: confirmGuessCard.imageUrl,
    };
    setConfirmGuessCard(null);
    setWaitingForGuessResult(true);
    peer.send({ type: 'GUESS_SUBMIT', guess });
    soundFX.pop();
  };

  const handleRespondToIncomingGuess = () => {
    if (!incomingGuess || !peer.role) return;
    const isCorrect = incomingGuess.cardId === mySecretId;
    const roundOver = isCorrect || rules.suddenDeathGuess;

    peer.send({
      type: 'GUESS_RESULT',
      guesserRole: incomingGuess.guesserRole,
      cardId: incomingGuess.cardId,
      cardName: incomingGuess.cardName,
      correct: isCorrect,
      roundOver,
      responderSecretId: roundOver ? mySecretId ?? undefined : undefined,
    });

    setGuesses((prev) => [
      ...prev,
      {
        id: makeId('guess'),
        guesserRole: incomingGuess.guesserRole,
        guesserName: incomingGuess.guesserName,
        cardId: incomingGuess.cardId,
        cardName: incomingGuess.cardName,
        correct: isCorrect,
        timestamp: Date.now(),
      },
    ]);

    if (roundOver) {
      const winnerRole: PlayerRole = isCorrect ? incomingGuess.guesserRole : peer.role;
      const myDisplay = playerName || (peer.role === 'host' ? 'Host' : 'Guest');
      const winnerName = winnerRole === peer.role ? myDisplay : incomingGuess.guesserName;

      if (mySecretId) {
        peer.send({ type: 'SECRET_REVEAL', role: peer.role, secretId: mySecretId });
      }

      const finalOutcome: RoundOutcome = {
        winnerRole,
        winnerName,
        reason: isCorrect ? 'correct_guess' : 'wrong_guess',
        lastGuessCardName: incomingGuess.cardName,
        hostSecretId: peer.role === 'host' ? mySecretId : partnerSecretId,
        guestSecretId: peer.role === 'guest' ? mySecretId : partnerSecretId,
        recordedAt: Date.now(),
      };

      // Broadcast outcome (partner will merge their own secret if missing)
      peer.send({ type: 'ROUND_OVER_SYNC', outcome: finalOutcome });
      setOutcome(finalOutcome);
      setPhase('round_over');
      if (winnerRole === peer.role) {
        soundFX.win();
      } else {
        soundFX.lose();
      }
      recordMatch(finalOutcome, finalOutcome.hostSecretId, finalOutcome.guestSecretId);
    } else {
      flash(`${incomingGuess.guesserName} guessed wrong — keep going!`);
    }

    setIncomingGuess(null);
  };

  // Ensure both secrets display in RoundOverModal even if reveal packet arrived a tick later
  useEffect(() => {
    if (!outcome || !peer.role) return;
    const myKey = peer.role === 'host' ? 'hostSecretId' : 'guestSecretId';
    const partnerKey = peer.role === 'host' ? 'guestSecretId' : 'hostSecretId';
    const needsMine = !outcome[myKey] && mySecretId;
    const needsPartner = !outcome[partnerKey] && partnerSecretId;
    if (needsMine || needsPartner) {
      setOutcome((prev) =>
        prev
          ? {
              ...prev,
              [myKey]: prev[myKey] ?? mySecretId,
              [partnerKey]: prev[partnerKey] ?? partnerSecretId,
            }
          : prev
      );
      if (needsMine && mySecretId) {
        peer.send({ type: 'SECRET_REVEAL', role: peer.role, secretId: mySecretId });
      }
      if (needsPartner && partnerSecretId) {
        const revealedName = activeDeck.cards.find((c) => c.id === partnerSecretId)?.name;
        if (revealedName) {
          setHistory((prev) => {
            if (prev.length === 0 || prev[0].round !== round) return prev;
            const updated = [...prev];
            updated[0] =
              peer.role === 'host'
                ? { ...updated[0], guestSecretName: revealedName }
                : { ...updated[0], hostSecretName: revealedName };
            saveHistory(updated);
            return updated;
          });
        }
      }
    }
  }, [mySecretId, outcome, partnerSecretId, peer]);

  const handleForfeit = () => {
    if (!peer.role) return;
    const winnerRole: PlayerRole = peer.role === 'host' ? 'guest' : 'host';
    const winnerName = partnerName || (winnerRole === 'host' ? 'Host' : 'Guest');
    if (mySecretId) {
      peer.send({ type: 'SECRET_REVEAL', role: peer.role, secretId: mySecretId });
    }
    peer.send({ type: 'FORFEIT', role: peer.role });
    const finalOutcome: RoundOutcome = {
      winnerRole,
      winnerName,
      reason: 'forfeit',
      hostSecretId: peer.role === 'host' ? mySecretId : partnerSecretId,
      guestSecretId: peer.role === 'guest' ? mySecretId : partnerSecretId,
      recordedAt: Date.now(),
    };
    setOutcome(finalOutcome);
    setPhase('round_over');
    soundFX.lose();
    recordMatch(finalOutcome, finalOutcome.hostSecretId, finalOutcome.guestSecretId);
  };

  const handleBackToLobby = () => {
    setPhase('lobby');
    setView('lobby');
    setOutcome(null);
    setIncomingGuess(null);
    setConfirmGuessCard(null);
    setWaitingForGuessResult(false);
    peer.send({ type: 'BACK_TO_LOBBY' });
  };

  const handleOpenSandbox = (deckOverride?: Deck) => {
    const deckToUse = deckOverride ?? hostActiveDeck;
    if (deckToUse.cards.length === 0) {
      flash('Add at least one name to preview the board.');
      return;
    }
    setOrderedCards(shuffleArray(deckToUse.cards));
    setMySecretId(null);
    setFlippedIds(new Set());
    setPhase('picking');
    setRound(1);
    setView('sandbox');
  };

  // Resolve secret card objects for modal
  const findCard = (id: string | null | undefined) =>
    id ? orderedCards.find((c) => c.id === id) ?? activeDeck.cards.find((c) => c.id === id) : undefined;

  const hostSecretCard = findCard(
    outcome?.hostSecretId ?? (peer.role === 'host' ? mySecretId : partnerSecretId)
  );
  const guestSecretCard = findCard(
    outcome?.guestSecretId ?? (peer.role === 'guest' ? mySecretId : partnerSecretId)
  );

  const hostDisplay = peer.role === 'host' ? playerName || 'Host' : partnerName || 'Host';
  const guestDisplay = peer.role === 'guest' ? playerName || 'Guest' : partnerName || 'Guest';

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        roomCode={view === 'lobby' || view === 'game' ? peer.roomCode : undefined}
        status={peer.status}
        latencyMs={peer.latencyMs}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        showDecksButton={view === 'home'}
        onOpenDecks={() => {
          setReturnToLobbyAfterDecks(false);
          setView('decks');
        }}
        onLeave={view === 'lobby' || view === 'game' ? handleLeave : undefined}
        onLogoClick={() => {
          if (view === 'home' || view === 'decks' || view === 'sandbox') {
            setView('home');
          }
        }}
        compact={view === 'game' || view === 'sandbox'}
      />

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            playerName={playerName}
            onChangePlayerName={handleChangePlayerName}
            activeDeck={hostActiveDeck}
            initialJoinCode={initialJoinCode}
            recentMatchesCount={history.length}
            recentMatches={history}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onOpenDecks={() => {
              setReturnToLobbyAfterDecks(false);
              setView('decks');
            }}
            onOpenSandbox={() => handleOpenSandbox()}
          />
        )}

        {view === 'decks' && (
          <DeckManager
            decks={decks}
            selectedDeckId={selectedDeckId}
            onSelectDeck={handleSelectDeck}
            onSaveDecks={handleSaveDecks}
            onBack={() => setView(returnToLobbyAfterDecks ? 'lobby' : 'home')}
            onPreviewDeck={(deck) => handleOpenSandbox(deck)}
          />
        )}

        {view === 'lobby' && peer.role && (
          <LobbyView
            roomCode={peer.roomCode}
            role={peer.role}
            status={peer.status}
            error={peer.error}
            myName={playerName}
            partnerName={partnerName}
            onChangeMyName={handleChangePlayerName}
            decks={decks}
            activeDeck={activeDeck}
            onSelectDeck={handleSelectDeck}
            onOpenDeckEditor={() => {
              setReturnToLobbyAfterDecks(true);
              setView('decks');
            }}
            rules={rules}
            onUpdateRules={handleUpdateRules}
            syncProgress={peer.syncProgress}
            onStartGame={handleStartGame}
            onRetry={
              peer.role === 'host'
                ? () => peer.createRoom()
                : () => peer.joinRoom(peer.roomCode)
            }
          />
        )}

        {(view === 'game' || view === 'sandbox') && (
          <GameView
            deck={view === 'sandbox' ? hostActiveDeck : activeDeck}
            orderedCards={orderedCards}
            phase={phase}
            myRole={peer.role ?? 'host'}
            myName={playerName || (peer.role === 'guest' ? 'Guest' : 'Host')}
            partnerName={partnerName || (peer.role === 'guest' ? 'Host' : 'Guest')}
            round={view === 'sandbox' ? 1 : round}
            myWins={peer.role === 'guest' ? guestWins : hostWins}
            partnerWins={peer.role === 'guest' ? hostWins : guestWins}
            mySecretId={mySecretId}
            partnerReady={partnerReady}
            flippedIds={flippedIds}
            partnerRemaining={partnerRemaining}
            clues={clues}
            history={history}
            isSandbox={view === 'sandbox'}
            waitingForGuessResult={waitingForGuessResult}
            onPickSecret={handlePickSecret}
            onRandomSecret={handleRandomSecret}
            onToggleFlip={handleToggleFlip}
            onResetFlips={handleResetFlips}
            onInitiateGuess={(card) => setConfirmGuessCard(card)}
            onAddClue={handleAddClue}
            onDeleteClue={handleDeleteClue}
            onForfeit={view === 'game' ? handleForfeit : undefined}
            onBackToHome={view === 'sandbox' ? () => setView('home') : undefined}
          />
        )}
      </main>

      {/* Modals */}
      {confirmGuessCard && (
        <ConfirmGuessModal
          card={confirmGuessCard}
          suddenDeath={rules.suddenDeathGuess}
          onConfirm={handleConfirmGuess}
          onCancel={() => setConfirmGuessCard(null)}
        />
      )}

      {incomingGuess && (
        <IncomingGuessModal
          guess={incomingGuess}
          guessedCard={findCard(incomingGuess.cardId)}
          isCorrect={incomingGuess.cardId === mySecretId}
          onRespond={handleRespondToIncomingGuess}
        />
      )}

      {phase === 'round_over' && outcome && peer.role && (
        <RoundOverModal
          outcome={outcome}
          myRole={peer.role}
          hostName={hostDisplay}
          guestName={guestDisplay}
          hostSecret={hostSecretCard}
          guestSecret={guestSecretCard}
          hostWins={hostWins}
          guestWins={guestWins}
          isHost={peer.role === 'host'}
          onRematch={handleStartGame}
          onBackToLobby={handleBackToLobby}
        />
      )}

      {/* Global toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 animate-pop-in rounded-full bg-[#2A2421] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
