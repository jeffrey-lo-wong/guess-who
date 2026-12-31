import { useState } from 'react';
import {
  Play,
  ArrowRight,
  Layers,
  Mic,
  Link2,
  ClipboardList,
  Sparkles,
  Eye,
} from 'lucide-react';
import type { Deck, MatchRecord } from '../types';
import { sanitizeRoomCode } from '../utils/roomCode';

interface HomeViewProps {
  playerName: string;
  onChangePlayerName: (name: string) => void;
  activeDeck: Deck;
  initialJoinCode?: string | null;
  recentMatchesCount: number;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onOpenDecks: () => void;
  onOpenSandbox: () => void;
  recentMatches: MatchRecord[];
}

export function HomeView({
  playerName,
  onChangePlayerName,
  activeDeck,
  initialJoinCode,
  recentMatchesCount,
  onCreateRoom,
  onJoinRoom,
  onOpenDecks,
  onOpenSandbox,
  recentMatches,
}: HomeViewProps) {
  const [joinCode, setJoinCode] = useState(initialJoinCode || '');

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeRoomCode(joinCode);
    if (cleaned.length < 3) return;
    onJoinRoom(cleaned);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero */}
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D96548]/20 bg-[#D96548]/8 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#B64D33]">
          <Sparkles className="h-3.5 w-3.5" />
          Made for two · No sign-up needed
        </div>

        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-[#2A2421] sm:text-6xl leading-[1.06]">
          Guess Who, <span className="text-[#D96548] italic pr-1.5">your</span> way.
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[#6E6259] sm:text-base">
          Paste your list of friends, inside jokes, or favorite characters. Send a room link, hop on
          voice, flip cards down, and keep score together in real time.
        </p>
      </div>

      {/* Main Entry Card */}
      <div className="mx-auto mt-8 max-w-xl rounded-3xl border border-[#2A2421]/10 bg-white/95 p-5 sm:p-7 paper-shadow-lg space-y-5">
        {/* Display Name */}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
            Your Display Name
          </label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => onChangePlayerName(e.target.value)}
            placeholder="What should your partner see?"
            maxLength={24}
            className="mt-1.5 w-full rounded-xl border border-[#2A2421]/12 bg-[#FAF6F0]/70 px-3.5 py-2.5 text-sm font-semibold text-[#2A2421] placeholder:text-[#6E6259]/50 focus:border-[#D96548] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D96548]/15"
          />
        </div>

        {/* Create Room */}
        <div className="rounded-2xl border border-[#D96548]/20 bg-[#FAF6F0]/70 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
                Selected Deck
              </div>
              <div className="truncate text-sm font-bold text-[#2A2421]">
                {activeDeck.name}{' '}
                <span className="font-normal text-[#6E6259]">
                  ({activeDeck.cards.length} names)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenDecks}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#2A2421]/12 bg-white px-3 py-1.5 text-xs font-bold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-[#D96548]" />
              Edit Deck
            </button>
          </div>

          <button
            type="button"
            onClick={onCreateRoom}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D96548] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#BA4E34] active:scale-[0.99] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            Create Private Room
          </button>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-[#6E6259]/60">
          <span className="h-px flex-1 bg-[#2A2421]/10" />
          <span>or join with code</span>
          <span className="h-px flex-1 bg-[#2A2421]/10" />
        </div>

        {/* Join Room */}
        <form onSubmit={handleJoin} className="flex gap-2">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
            placeholder="ROOM CODE"
            maxLength={8}
            className="min-w-0 flex-1 rounded-xl border border-[#2A2421]/14 bg-[#FAF6F0]/70 px-3.5 py-2.5 text-center font-mono text-sm font-bold tracking-[0.2em] text-[#2A2421] uppercase placeholder:font-sans placeholder:tracking-normal placeholder:font-medium placeholder:text-[#6E6259]/50 focus:border-[#5E8068] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5E8068]/15"
          />
          <button
            type="submit"
            disabled={joinCode.length < 3}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#5E8068] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#486551] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Join</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Secondary action */}
        <div className="flex items-center justify-center pt-1">
          <button
            type="button"
            onClick={onOpenSandbox}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6259] underline-offset-4 transition hover:text-[#2A2421] hover:underline cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            Try the board solo with your current deck
          </button>
        </div>
      </div>

      {/* Feature highlights */}
      <div className="mx-auto mt-10 grid max-w-4xl gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#2A2421]/8 bg-white/70 p-4">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#D96548]/12 text-[#D96548]">
            <Link2 className="h-4 w-4" />
          </div>
          <h3 className="font-display text-base font-bold text-[#2A2421]">Direct Peer-to-Peer</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#6E6259]">
            Share one link and play directly between browsers — no account, no database, totally free.
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A2421]/8 bg-white/70 p-4">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#5E8068]/12 text-[#5E8068]">
            <Mic className="h-4 w-4" />
          </div>
          <h3 className="font-display text-base font-bold text-[#2A2421]">Built for Voice Play</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#6E6259]">
            No clunky chat boxes. Ask questions over your call and jot down YES/NO clues so nothing gets forgotten.
          </p>
        </div>

        <div className="rounded-2xl border border-[#2A2421]/8 bg-white/70 p-4">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6A94C]/20 text-[#9B6309]">
            <ClipboardList className="h-4 w-4" />
          </div>
          <h3 className="font-display text-base font-bold text-[#2A2421]">
            Keep the Record
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#6E6259]">
            {recentMatchesCount > 0
              ? `${recentMatchesCount} saved ${recentMatchesCount === 1 ? 'round' : 'rounds'} in your match history so far.`
              : 'Every finished round saves winners, secret cards, and clue logs automatically.'}
          </p>
        </div>
      </div>

      {/* Tiny recent matches strip if any */}
      {recentMatches.length > 0 && (
        <div className="mx-auto mt-6 max-w-4xl rounded-2xl border border-[#2A2421]/8 bg-white/65 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider text-[#6E6259]">
              Latest Round
            </span>
            <span className="text-[#2A2421]">
              <strong>{recentMatches[0].winnerName}</strong> won Round {recentMatches[0].round} on{' '}
              <em>{recentMatches[0].deckName}</em> ({recentMatches[0].hostSecretName} vs{' '}
              {recentMatches[0].guestSecretName})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
