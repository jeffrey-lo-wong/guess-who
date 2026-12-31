import { useMemo, useState } from 'react';
import {
  Crosshair,
  Shuffle,
  RotateCcw,
  ClipboardList,
  Search,
  Eye,
  EyeOff,
  Star,
  Flag,
  Layers,
  Check,
  X,
} from 'lucide-react';
import type {
  CardItem,
  ClueAnswer,
  ClueLogEntry,
  Deck,
  GamePhase,
  MatchRecord,
  PlayerRole,
} from '../types';
import { AvatarCard } from './AvatarCard';
import { ClueLogPanel } from './ClueLogPanel';

interface GameViewProps {
  deck: Deck;
  orderedCards: CardItem[];
  phase: GamePhase;
  myRole: PlayerRole;
  myName: string;
  partnerName: string;
  round: number;
  myWins: number;
  partnerWins: number;
  mySecretId: string | null;
  partnerReady: boolean;
  flippedIds: Set<string>;
  partnerRemaining: number;
  clues: ClueLogEntry[];
  history: MatchRecord[];
  isSandbox?: boolean;
  waitingForGuessResult?: boolean;
  onPickSecret: (cardId: string) => void;
  onRandomSecret: () => void;
  onToggleFlip: (cardId: string) => void;
  onResetFlips: () => void;
  onInitiateGuess: (card: CardItem) => void;
  onAddClue: (text: string, answer: ClueAnswer, askedBy: 'me' | 'partner' | 'note') => void;
  onDeleteClue: (id: string) => void;
  onForfeit?: () => void;
  onBackToHome?: () => void;
}

export function GameView({
  deck,
  orderedCards,
  phase,
  myRole,
  myName,
  partnerName,
  round,
  myWins,
  partnerWins,
  mySecretId,
  partnerReady,
  flippedIds,
  partnerRemaining,
  clues,
  history,
  isSandbox = false,
  waitingForGuessResult = false,
  onPickSecret,
  onRandomSecret,
  onToggleFlip,
  onResetFlips,
  onInitiateGuess,
  onAddClue,
  onDeleteClue,
  onForfeit,
  onBackToHome,
}: GameViewProps) {
  const [guessMode, setGuessMode] = useState(false);
  const [filter, setFilter] = useState<'all' | 'remaining' | 'out'>('all');
  const [search, setSearch] = useState('');
  const [hideFlipped, setHideFlipped] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [peekSecretOpen, setPeekSecretOpen] = useState(false);
  const [dimMode, setDimMode] = useState<'flip' | 'dim'>('flip');
  const [confirmForfeit, setConfirmForfeit] = useState(false);

  const mySecretCard = useMemo(
    () => orderedCards.find((c) => c.id === mySecretId) ?? null,
    [orderedCards, mySecretId]
  );

  const totalCards = orderedCards.length;
  const remainingCount = totalCards - flippedIds.size;
  const roundCluesCount = clues.filter((c) => c.round === round).length;

  const visibleCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orderedCards.filter((card) => {
      if (q && !card.name.toLowerCase().includes(q)) return false;
      const isFlipped = flippedIds.has(card.id);
      if (hideFlipped && isFlipped) return false;
      if (filter === 'remaining' && isFlipped) return false;
      if (filter === 'out' && !isFlipped) return false;
      return true;
    });
  }, [orderedCards, search, filter, flippedIds, hideFlipped]);

  // Adaptive grid columns based on deck size
  const gridColsClass =
    totalCards <= 12
      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-4 xl:grid-cols-5'
      : totalCards <= 24
        ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6'
        : 'grid-cols-3 sm:grid-cols-5 md:grid-cols-6 xl:grid-cols-7';

  const handleCardClick = (card: CardItem) => {
    if (phase === 'picking') {
      onPickSecret(card.id);
      return;
    }
    if (phase !== 'playing') return;

    if (guessMode) {
      if (flippedIds.has(card.id)) return;
      setGuessMode(false);
      onInitiateGuess(card);
      return;
    }

    onToggleFlip(card.id);
  };

  return (
    <div className="flex h-[calc(100vh-53px)] overflow-hidden">
      {/* Left: Main game area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Status / Scoreboard bar */}
        <div className="border-b border-[#2A2421]/8 bg-white/80 px-3 py-2.5 sm:px-5 backdrop-blur-xs">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            {/* Secret card pill */}
            <div className="flex items-center gap-2">
              {mySecretCard ? (
                <button
                  type="button"
                  onClick={() => setPeekSecretOpen(true)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-[#D96548]/30 bg-[#D96548]/8 px-2.5 py-1.5 text-left transition hover:bg-[#D96548]/14 cursor-pointer"
                >
                  <Star className="h-3.5 w-3.5 shrink-0 fill-[#D96548] text-[#D96548]" />
                  <div className="leading-tight">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-[#B64D33]">
                      Your Secret
                    </div>
                    <div className="max-w-[110px] truncate text-xs font-bold text-[#2A2421] sm:max-w-[140px]">
                      {mySecretCard.name}
                    </div>
                  </div>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-dashed border-[#5E8068]/40 bg-[#5E8068]/8 px-3 py-1.5 text-xs font-bold text-[#3D5A46]">
                  Pick your secret card below
                </div>
              )}

              {!isSandbox && (
                <div className="hidden items-center gap-2 rounded-2xl bg-[#F2EAE0] px-3 py-1.5 text-xs sm:inline-flex">
                  <span className="font-semibold text-[#6E6259]">R{round}</span>
                  <span className="h-3 w-px bg-[#2A2421]/15" />
                  <span className="font-bold text-[#2A2421]">
                    {myName || 'You'} {myWins}
                  </span>
                  <span className="text-[#6E6259]">–</span>
                  <span className="font-bold text-[#2A2421]">
                    {partnerWins} {partnerName || 'Partner'}
                  </span>
                </div>
              )}

              {isSandbox && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E6A94C]/20 px-2.5 py-1 text-[11px] font-bold text-[#7A500B]">
                  <Layers className="h-3 w-3" />
                  Solo Preview · {deck.name}
                </div>
              )}
            </div>

            {/* Right controls: counts + guess button + log toggle */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-[#2A2421]/8 bg-[#FAF6F0] px-2.5 py-1.5 text-[11px] font-semibold">
                <span className="text-[#2A2421]">
                  You: <strong>{remainingCount}</strong>/{totalCards}
                </span>
                {!isSandbox && (
                  <>
                    <span className="h-3 w-px bg-[#2A2421]/15" />
                    <span className="text-[#6E6259]">
                      {partnerName || 'Partner'}: <strong>{partnerRemaining}</strong>
                    </span>
                  </>
                )}
              </div>

              {phase === 'playing' && !isSandbox && (
                <button
                  type="button"
                  disabled={waitingForGuessResult}
                  onClick={() => setGuessMode((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50 ${
                    guessMode
                      ? 'bg-[#2A2421] text-white ring-2 ring-[#D96548]'
                      : 'bg-[#D96548] text-white hover:bg-[#BA4E34]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>{guessMode ? 'Cancel Guess' : 'Make Guess'}</span>
                </button>
              )}

              {/* Mobile clue drawer button */}
              <button
                type="button"
                onClick={() => setMobilePanelOpen(true)}
                className="relative inline-flex items-center gap-1.5 rounded-xl border border-[#2A2421]/12 bg-white px-2.5 py-2 text-xs font-bold text-[#2A2421] shadow-2xs transition hover:bg-[#F2EAE0] lg:hidden cursor-pointer"
              >
                <ClipboardList className="h-3.5 w-3.5 text-[#D96548]" />
                <span>Log</span>
                {roundCluesCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D96548] px-1 text-[9px] font-bold text-white">
                    {roundCluesCount}
                  </span>
                )}
              </button>

              {isSandbox && onBackToHome && (
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="rounded-xl border border-[#2A2421]/12 bg-white px-3 py-2 text-xs font-bold text-[#2A2421] hover:bg-[#F2EAE0] cursor-pointer"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Phase helper banners */}
        {phase === 'picking' && (
          <div className="border-b border-[#5E8068]/20 bg-[#DCEAE0]/60 px-4 py-2.5">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-[#264230]">
                {mySecretCard ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-emerald-700" />
                    You picked <strong>{mySecretCard.name}</strong>!{' '}
                    {partnerReady
                      ? 'Both ready!'
                      : `Waiting for ${partnerName || 'partner'} to pick…`}
                  </span>
                ) : (
                  'Tap any card below to be your secret person (only you can see it).'
                )}
              </div>
              <button
                type="button"
                onClick={onRandomSecret}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#5E8068] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#486551] cursor-pointer"
              >
                <Shuffle className="h-3 w-3" />
                Pick Random
              </button>
            </div>
          </div>
        )}

        {guessMode && (
          <div className="border-b border-[#D96548]/25 bg-[#D96548]/10 px-4 py-2 text-center text-xs font-bold text-[#8E321B]">
            Tap the card you want to guess as {partnerName || 'your partner'}’s secret person!
          </div>
        )}

        {waitingForGuessResult && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-bold text-amber-900">
            Waiting for {partnerName || 'your partner'} to reveal if your guess is right…
          </div>
        )}

        {/* Filter & Utility toolbar */}
        <div className="border-b border-[#2A2421]/6 bg-[#FAF6F0]/80 px-3 py-2 sm:px-5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Search */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6259]/60" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Find name…"
                  className="w-32 sm:w-40 rounded-lg border border-[#2A2421]/10 bg-white py-1 pl-7 pr-2 text-xs text-[#2A2421] placeholder:text-[#6E6259]/50 focus:border-[#D96548] focus:outline-none"
                />
              </div>

              {/* Filter chips */}
              <div className="flex rounded-lg bg-[#F2EAE0] p-0.5 text-[11px] font-semibold">
                {(['all', 'remaining', 'out'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-md px-2 py-0.5 capitalize transition cursor-pointer ${
                      filter === f
                        ? 'bg-white text-[#2A2421] shadow-2xs'
                        : 'text-[#6E6259] hover:text-[#2A2421]'
                    }`}
                  >
                    {f === 'all' ? 'All' : f === 'remaining' ? `Left (${remainingCount})` : `Out (${flippedIds.size})`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHideFlipped((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  hideFlipped
                    ? 'border-[#5E8068] bg-[#5E8068]/10 text-[#34503D]'
                    : 'border-[#2A2421]/10 bg-white text-[#6E6259] hover:text-[#2A2421]'
                }`}
                title="Hide flipped-down cards"
              >
                {hideFlipped ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                <span className="hidden sm:inline">{hideFlipped ? 'Hiding out' : 'Show out'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDimMode((m) => (m === 'flip' ? 'dim' : 'flip'))}
                className="rounded-lg border border-[#2A2421]/10 bg-white px-2 py-1 text-[11px] font-semibold text-[#6E6259] transition hover:text-[#2A2421] cursor-pointer"
                title="Switch between 3D card flip and dim style"
              >
                {dimMode === 'flip' ? '3D Flip' : 'Dim Style'}
              </button>

              {flippedIds.size > 0 && (
                <button
                  type="button"
                  onClick={onResetFlips}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2A2421]/10 bg-white px-2 py-1 text-[11px] font-semibold text-[#6E6259] transition hover:text-[#2A2421] cursor-pointer"
                  title="Flip all cards back up"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}

              {phase === 'playing' && !isSandbox && onForfeit && (
                <button
                  type="button"
                  onClick={() => setConfirmForfeit(true)}
                  className="rounded-lg border border-[#2A2421]/10 bg-white p-1 text-[#6E6259] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  title="Concede round"
                >
                  <Flag className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable card board */}
        <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5">
          <div className="mx-auto max-w-6xl">
            {visibleCards.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#6E6259]">
                No cards match this filter.
              </div>
            ) : (
              <div className={`grid gap-2.5 sm:gap-3.5 ${gridColsClass}`}>
                {visibleCards.map((card) => (
                  <AvatarCard
                    key={card.id}
                    card={card}
                    flipped={phase !== 'picking' && flippedIds.has(card.id)}
                    isSecret={phase === 'picking' && mySecretId === card.id}
                    pickMode={phase === 'picking'}
                    guessMode={guessMode && !flippedIds.has(card.id)}
                    dimMode={dimMode}
                    onClick={() => handleCardClick(card)}
                  />
                ))}
              </div>
            )}

            {/* Mobile count summary footer */}
            <div className="mt-5 flex items-center justify-center gap-4 text-[11px] font-semibold text-[#6E6259] md:hidden">
              <span>You left: {remainingCount}/{totalCards}</span>
              {!isSandbox && (
                <>
                  <span>·</span>
                  <span>
                    {partnerName || 'Partner'} left: {partnerRemaining}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Desktop persistent Clue & History panel */}
      <aside className="hidden w-80 shrink-0 lg:block xl:w-88">
        <ClueLogPanel
          entries={clues}
          history={history}
          myRole={myRole}
          myName={myName}
          partnerName={partnerName}
          round={round}
          onAddEntry={onAddClue}
          onDeleteEntry={onDeleteClue}
          isSandbox={isSandbox}
        />
      </aside>

      {/* Mobile slide-over Clue & History panel */}
      {mobilePanelOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#2A2421]/40 backdrop-blur-xs lg:hidden">
          <div className="h-full w-full max-w-sm shadow-2xl">
            <ClueLogPanel
              entries={clues}
              history={history}
              myRole={myRole}
              myName={myName}
              partnerName={partnerName}
              round={round}
              onAddEntry={onAddClue}
              onDeleteEntry={onDeleteClue}
              onCloseMobile={() => setMobilePanelOpen(false)}
              isSandbox={isSandbox}
            />
          </div>
        </div>
      )}

      {/* Peek secret card modal */}
      {peekSecretOpen && mySecretCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/45 p-4 backdrop-blur-xs"
          onClick={() => setPeekSecretOpen(false)}
        >
          <div
            className="animate-pop-in w-full max-w-xs rounded-3xl border border-[#2A2421]/10 bg-[#FAF6F0] p-5 text-center paper-shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D96548]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#B64D33]">
                <Star className="h-3 w-3 fill-current" />
                Your Secret Card
              </span>
              <button
                type="button"
                onClick={() => setPeekSecretOpen(false)}
                className="rounded-lg p-1 text-[#6E6259] hover:bg-[#F2EAE0] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mx-auto max-w-[190px]">
              <AvatarCard card={mySecretCard} size="lg" disabled />
            </div>
            <p className="mt-3 text-xs text-[#6E6259]">
              Answer {partnerName || 'your partner'}’s questions about <strong>{mySecretCard.name}</strong>!
            </p>
          </div>
        </div>
      )}

      {/* Confirm forfeit modal */}
      {confirmForfeit && onForfeit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/45 p-4 backdrop-blur-xs">
          <div className="animate-pop-in w-full max-w-xs rounded-3xl border border-[#2A2421]/10 bg-[#FAF6F0] p-5 text-center paper-shadow-lg">
            <h3 className="font-display text-xl font-bold text-[#2A2421]">Concede this round?</h3>
            <p className="mt-1.5 text-xs text-[#6E6259]">
              {partnerName || 'Your partner'} will win this round and both secret cards will be revealed.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmForfeit(false)}
                className="rounded-xl border border-[#2A2421]/12 bg-white py-2 text-xs font-semibold text-[#2A2421] cursor-pointer"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmForfeit(false);
                  onForfeit();
                }}
                className="rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                Concede
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
