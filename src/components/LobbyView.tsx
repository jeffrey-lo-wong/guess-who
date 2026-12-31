import { useState } from 'react';
import {
  Copy,
  Check,
  Play,
  Layers,
  Users,
  Sparkles,
  Wifi,
  AlertCircle,
  Loader2,
  Shuffle,
  ShieldAlert,
} from 'lucide-react';
import type { ConnectionStatus, Deck, GameRules, PlayerRole } from '../types';
import { getInviteUrl } from '../utils/roomCode';

interface LobbyViewProps {
  roomCode: string;
  role: PlayerRole;
  status: ConnectionStatus;
  error: string | null;
  myName: string;
  partnerName: string;
  onChangeMyName: (name: string) => void;
  decks: Deck[];
  activeDeck: Deck;
  onSelectDeck: (id: string) => void;
  onOpenDeckEditor: () => void;
  rules: GameRules;
  onUpdateRules: (rules: GameRules) => void;
  syncProgress: { sent: number; total: number } | null;
  onStartGame: () => void;
  onRetry?: () => void;
}

export function LobbyView({
  roomCode,
  role,
  status,
  error,
  myName,
  partnerName,
  onChangeMyName,
  decks,
  activeDeck,
  onSelectDeck,
  onOpenDeckEditor,
  rules,
  onUpdateRules,
  syncProgress,
  onStartGame,
  onRetry,
}: LobbyViewProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const isHost = role === 'host';
  const isConnected = status === 'connected';
  const inviteUrl = getInviteUrl(roomCode);

  const copyText = async (text: string, which: 'link' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    if (which === 'link') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } else {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const canStart = isHost && isConnected && activeDeck.cards.length >= 2;

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6 sm:py-6 space-y-4">
      {/* Header banner */}
      <div className="rounded-3xl border border-[#2A2421]/10 bg-white/90 p-5 sm:p-6 text-center paper-shadow">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2EAE0] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
          <Wifi className="h-3.5 w-3.5 text-[#5E8068]" />
          {isHost ? 'Hosting Room' : 'Joining Room'}
        </div>

        <h1 className="mt-3 font-display text-3xl font-bold text-[#2A2421] sm:text-4xl">
          Room <span className="font-mono tracking-widest text-[#D96548]">{roomCode}</span>
        </h1>

        <p className="mt-1.5 text-sm text-[#6E6259]">
          {isConnected
            ? 'You’re both connected! Pick a deck and hop in.'
            : isHost
              ? 'Send this link or code to your partner so they can join.'
              : 'Connecting to your host’s room…'}
        </p>

        {/* Share controls */}
        {isHost && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'link')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D96548] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#BA4E34] cursor-pointer"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link'}
            </button>
            <button
              type="button"
              onClick={() => copyText(roomCode, 'code')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#2A2421]/12 bg-[#FAF6F0] px-4 py-2.5 text-xs font-bold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
            >
              {copiedCode ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copiedCode ? 'Code Copied' : `Copy Code: ${roomCode}`}
            </button>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                Try Again
              </button>
            )}
          </div>
        )}

        {/* Players row */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Me */}
          <div className="rounded-2xl border border-[#2A2421]/10 bg-[#FAF6F0] p-4 text-left">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
              <span>You ({isHost ? 'Host' : 'Guest'})</span>
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Ready
              </span>
            </div>
            <input
              type="text"
              value={myName}
              onChange={(e) => onChangeMyName(e.target.value)}
              placeholder="Your name"
              maxLength={24}
              className="mt-2 w-full rounded-xl border border-[#2A2421]/12 bg-white px-3 py-2 text-sm font-bold text-[#2A2421] focus:border-[#D96548] focus:outline-none focus:ring-2 focus:ring-[#D96548]/15"
            />
          </div>

          {/* Partner */}
          <div className="rounded-2xl border border-[#2A2421]/10 bg-[#FAF6F0] p-4 text-left">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
              <span>Partner ({isHost ? 'Guest' : 'Host'})</span>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Joined
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Waiting
                </span>
              )}
            </div>
            <div className="mt-2 flex h-[38px] items-center rounded-xl border border-dashed border-[#2A2421]/15 bg-white/70 px-3 text-sm font-bold text-[#2A2421]">
              {isConnected ? (
                partnerName || (isHost ? 'Guest' : 'Host')
              ) : (
                <span className="font-normal text-[#6E6259]">Waiting to connect…</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Deck & Rules */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Deck card */}
        <div className="rounded-3xl border border-[#2A2421]/10 bg-white/90 p-4 sm:p-5 paper-shadow space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#D96548]" />
              <h2 className="font-display text-lg font-bold text-[#2A2421]">Deck</h2>
            </div>
            {isHost && (
              <button
                type="button"
                onClick={onOpenDeckEditor}
                className="text-xs font-bold text-[#D96548] hover:text-[#BA4E34] cursor-pointer"
              >
                Edit / Paste Names
              </button>
            )}
          </div>

          {isHost ? (
            <div className="space-y-2">
              {decks.map((d) => {
                const selected = d.id === activeDeck.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDeck(d.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                      selected
                        ? 'border-[#D96548] bg-[#D96548]/6'
                        : 'border-[#2A2421]/8 bg-[#FAF6F0]/60 hover:bg-[#FAF6F0]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#2A2421]">{d.name}</div>
                      <div className="text-[11px] text-[#6E6259]">
                        {d.cards.length} names · {d.cards.filter((c) => c.imageUrl).length} photos
                      </div>
                    </div>
                    {selected && <Check className="h-4 w-4 shrink-0 text-[#D96548]" />}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FAF6F0] p-4">
              <div className="text-sm font-bold text-[#2A2421]">
                {activeDeck.cards.length > 0 ? activeDeck.name : 'Waiting for host deck…'}
              </div>
              <div className="mt-1 text-xs text-[#6E6259]">
                {activeDeck.cards.length > 0
                  ? `${activeDeck.cards.length} cards synced from host`
                  : 'The host’s names & photos will appear automatically.'}
              </div>
            </div>
          )}

          {syncProgress && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-[#6E6259]">
                <span>Syncing photos…</span>
                <span>
                  {syncProgress.sent} / {syncProgress.total}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#F2EAE0]">
                <div
                  className="h-full rounded-full bg-[#5E8068] transition-all"
                  style={{ width: `${(syncProgress.sent / Math.max(1, syncProgress.total)) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Rules card */}
        <div className="rounded-3xl border border-[#2A2421]/10 bg-white/90 p-4 sm:p-5 paper-shadow space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#5E8068]" />
            <h2 className="font-display text-lg font-bold text-[#2A2421]">House Rules</h2>
          </div>

          <div className="space-y-3 text-xs">
            <label
              className={`flex items-start justify-between gap-3 rounded-xl border border-[#2A2421]/8 bg-[#FAF6F0]/60 p-3 ${
                isHost ? 'cursor-pointer' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 font-bold text-[#2A2421]">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#D96548]" />
                  Sudden-death final guess
                </div>
                <p className="mt-0.5 text-[11px] text-[#6E6259]">
                  Wrong guess loses the round immediately (classic Guess Who).
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isHost}
                checked={rules.suddenDeathGuess}
                onChange={(e) => onUpdateRules({ ...rules, suddenDeathGuess: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-[#D96548]"
              />
            </label>

            <label
              className={`flex items-start justify-between gap-3 rounded-xl border border-[#2A2421]/8 bg-[#FAF6F0]/60 p-3 ${
                isHost ? 'cursor-pointer' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 font-bold text-[#2A2421]">
                  <Shuffle className="h-3.5 w-3.5 text-[#5E8068]" />
                  Auto-assign secret cards
                </div>
                <p className="mt-0.5 text-[11px] text-[#6E6259]">
                  Pick random secrets automatically instead of choosing manually.
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isHost}
                checked={rules.autoAssignSecret}
                onChange={(e) => onUpdateRules({ ...rules, autoAssignSecret: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-[#5E8068]"
              />
            </label>

            <label
              className={`flex items-start justify-between gap-3 rounded-xl border border-[#2A2421]/8 bg-[#FAF6F0]/60 p-3 ${
                isHost ? 'cursor-pointer' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 font-bold text-[#2A2421]">
                  <Users className="h-3.5 w-3.5 text-[#4E6E81]" />
                  Shuffle each board separately
                </div>
                <p className="mt-0.5 text-[11px] text-[#6E6259]">
                  Prevents accidentally spotting your partner’s row/column position.
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isHost}
                checked={rules.shuffleBoardPerPlayer}
                onChange={(e) =>
                  onUpdateRules({ ...rules, shuffleBoardPerPlayer: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 accent-[#4E6E81]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Start button */}
      <div className="flex justify-center pt-1">
        {isHost ? (
          <button
            type="button"
            disabled={!canStart}
            onClick={onStartGame}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#D96548] px-8 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-[#BA4E34] disabled:opacity-45 disabled:hover:bg-[#D96548] cursor-pointer disabled:cursor-not-allowed"
          >
            <Play className="h-5 w-5 fill-current" />
            {!isConnected
              ? 'Waiting for partner to join…'
              : activeDeck.cards.length < 2
                ? 'Add at least 2 names'
                : 'Start Game'}
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-[#2A2421]/10 bg-white/90 px-6 py-3 text-sm font-semibold text-[#6E6259] paper-shadow">
            <Loader2 className={`h-4 w-4 ${isConnected ? 'text-[#5E8068]' : 'animate-spin'}`} />
            {isConnected
              ? `Waiting for ${partnerName || 'host'} to start the round…`
              : 'Connecting to room…'}
          </div>
        )}
      </div>
    </div>
  );
}
