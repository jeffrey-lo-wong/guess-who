import { useMemo } from 'react';
import { Crosshair, Sparkles, Trophy, RotateCcw, Home, X, CheckCircle2, XCircle } from 'lucide-react';
import type { CardItem, PendingGuess, PlayerRole, RoundOutcome } from '../types';
import { AvatarCard } from './AvatarCard';

interface ConfirmGuessModalProps {
  card: CardItem;
  suddenDeath: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmGuessModal({
  card,
  suddenDeath,
  onConfirm,
  onCancel,
}: ConfirmGuessModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/45 p-4 backdrop-blur-xs">
      <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-[#2A2421]/10 bg-[#FAF6F0] p-6 paper-shadow-lg">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D96548]/12 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#D96548]">
              <Crosshair className="h-3.5 w-3.5" />
              Final Guess
            </div>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#2A2421]">
              Is it {card.name}?
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl p-1.5 text-[#6E6259] hover:bg-[#F2EAE0] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-auto my-4 max-w-[170px]">
          <AvatarCard card={card} size="lg" disabled />
        </div>

        <p className="text-center text-xs leading-relaxed text-[#6E6259]">
          {suddenDeath
            ? 'Sudden death is ON: a wrong guess ends the round immediately!'
            : 'If you’re wrong, this card flips down and you can keep asking.'}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#2A2421]/12 bg-white py-2.5 text-sm font-semibold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-[#D96548] py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#BA4E34] cursor-pointer"
          >
            Lock In Guess
          </button>
        </div>
      </div>
    </div>
  );
}

interface IncomingGuessModalProps {
  guess: PendingGuess;
  guessedCard?: CardItem;
  isCorrect: boolean;
  onRespond: () => void;
}

export function IncomingGuessModal({
  guess,
  guessedCard,
  isCorrect,
  onRespond,
}: IncomingGuessModalProps) {
  const displayCard: CardItem = guessedCard ?? {
    id: guess.cardId,
    name: guess.cardName,
    imageUrl: guess.cardImageUrl,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/55 p-4 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-[#2A2421]/10 bg-[#FAF6F0] p-6 text-center paper-shadow-lg">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
          <Sparkles className="h-3.5 w-3.5" />
          Incoming Guess!
        </div>

        <h3 className="mt-3 font-display text-2xl font-bold text-[#2A2421]">
          {guess.guesserName} guessed…
        </h3>

        <div className="mx-auto my-4 max-w-[165px]">
          <AvatarCard card={displayCard} size="lg" disabled />
        </div>

        <div
          className={`mx-auto mb-5 inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-bold ${
            isCorrect
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-rose-100 text-rose-800'
          }`}
        >
          {isCorrect ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>They nailed it!</span>
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4" />
              <span>Nope, not your person!</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onRespond}
          className={`w-full rounded-xl py-3 text-sm font-bold text-white shadow-sm transition cursor-pointer ${
            isCorrect
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-[#D96548] hover:bg-[#BA4E34]'
          }`}
        >
          {isCorrect ? 'Reveal & Celebrate' : 'Tell Them Nope'}
        </button>
      </div>
    </div>
  );
}

interface RoundOverModalProps {
  outcome: RoundOutcome;
  myRole: PlayerRole;
  hostName: string;
  guestName: string;
  hostSecret?: CardItem;
  guestSecret?: CardItem;
  hostWins: number;
  guestWins: number;
  isHost: boolean;
  onRematch: () => void;
  onBackToLobby: () => void;
}

const CONFETTI_COLORS = ['#D96548', '#5E8068', '#E6A94C', '#4E6E81', '#855A72', '#F7E1D7'];

export function RoundOverModal({
  outcome,
  myRole,
  hostName,
  guestName,
  hostSecret,
  guestSecret,
  hostWins,
  guestWins,
  isHost,
  onRematch,
  onBackToLobby,
}: RoundOverModalProps) {
  const iWon = outcome.winnerRole === myRole;

  const confettiPieces = useMemo(() => {
    if (!iWon) return [];
    return Array.from({ length: 38 }).map((_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 0.9}s`,
      duration: `${2.2 + Math.random() * 1.8}s`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotate: `${Math.random() * 360}deg`,
    }));
  }, [iWon]);

  const reasonText =
    outcome.reason === 'correct_guess'
      ? `Guessed ${outcome.lastGuessCardName ?? 'correctly'}!`
      : outcome.reason === 'wrong_guess'
        ? `Wrong guess on ${outcome.lastGuessCardName ?? 'a card'}`
        : 'Conceded the round';

  return (
    <>
      {iWon &&
        confettiPieces.map((p) => (
          <div
            key={p.id}
            className="confetti-piece"
            style={{
              left: p.left,
              backgroundColor: p.color,
              animationDelay: p.delay,
              animationDuration: p.duration,
              transform: `rotate(${p.rotate})`,
            }}
          />
        ))}

      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A2421]/50 p-4 backdrop-blur-sm">
        <div className="animate-pop-in w-full max-w-md rounded-3xl border border-[#2A2421]/10 bg-[#FAF6F0] p-6 text-center paper-shadow-lg">
          <div
            className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${
              iWon ? 'bg-[#E6A94C]/25 text-[#B67610]' : 'bg-[#4E6E81]/15 text-[#4E6E81]'
            }`}
          >
            <Trophy className="h-7 w-7" />
          </div>

          <h2 className="font-display text-3xl font-bold text-[#2A2421]">
            {iWon ? 'You won!' : `${outcome.winnerName} wins!`}
          </h2>
          <p className="mt-1 text-sm text-[#6E6259]">{reasonText}</p>

          {/* Both secrets reveal */}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-[#2A2421]/8 bg-white/80 p-2.5">
              <div className="mb-1.5 truncate text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
                {hostName}’s pick
              </div>
              {hostSecret ? (
                <AvatarCard card={hostSecret} size="sm" disabled />
              ) : (
                <div className="flex aspect-[4/5] items-center justify-center rounded-xl bg-[#F2EAE0] text-xs font-medium text-[#6E6259]">
                  Hidden
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-[#2A2421]/8 bg-white/80 p-2.5">
              <div className="mb-1.5 truncate text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
                {guestName}’s pick
              </div>
              {guestSecret ? (
                <AvatarCard card={guestSecret} size="sm" disabled />
              ) : (
                <div className="flex aspect-[4/5] items-center justify-center rounded-xl bg-[#F2EAE0] text-xs font-medium text-[#6E6259]">
                  Hidden
                </div>
              )}
            </div>
          </div>

          {/* Running scoreboard */}
          <div className="mt-4 flex items-center justify-center gap-6 rounded-2xl bg-[#F2EAE0] py-2.5 text-sm">
            <div>
              <span className="text-xs text-[#6E6259]">{hostName}: </span>
              <span className="font-display text-lg font-bold text-[#2A2421]">{hostWins}</span>
            </div>
            <span className="h-4 w-px bg-[#2A2421]/15" />
            <div>
              <span className="text-xs text-[#6E6259]">{guestName}: </span>
              <span className="font-display text-lg font-bold text-[#2A2421]">{guestWins}</span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2A2421]/12 bg-white py-2.5 text-sm font-semibold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
            >
              <Home className="h-4 w-4" />
              Lobby
            </button>
            {isHost ? (
              <button
                type="button"
                onClick={onRematch}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D96548] py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#BA4E34] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
            ) : (
              <div className="flex items-center justify-center rounded-xl border border-dashed border-[#2A2421]/18 bg-white/60 px-2 py-2.5 text-xs font-semibold text-[#6E6259]">
                Waiting for host…
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
