import { Volume2, VolumeX, Layers, LogOut, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import type { ConnectionStatus } from '../types';
import { getInviteUrl } from '../utils/roomCode';

interface HeaderProps {
  roomCode?: string;
  status: ConnectionStatus;
  latencyMs?: number | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenDecks?: () => void;
  onLeave?: () => void;
  onLogoClick?: () => void;
  showDecksButton?: boolean;
  compact?: boolean;
}

export function Header({
  roomCode,
  status,
  latencyMs,
  soundEnabled,
  onToggleSound,
  onOpenDecks,
  onLeave,
  onLogoClick,
  showDecksButton = false,
  compact = false,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(getInviteUrl(roomCode));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback: copy plain code
      try {
        await navigator.clipboard.writeText(roomCode);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // ignore
      }
    }
  };

  const dotColor =
    status === 'connected'
      ? 'bg-emerald-500'
      : status === 'waiting' || status === 'connecting' || status === 'creating' || status === 'reconnecting'
        ? 'bg-amber-400 animate-pulse'
        : status === 'error' || status === 'disconnected'
          ? 'bg-rose-500'
          : 'bg-stone-300';

  const statusLabel =
    status === 'connected'
      ? latencyMs
        ? `Live · ${latencyMs}ms`
        : 'Live'
      : status === 'waiting'
        ? 'Waiting'
        : status === 'connecting' || status === 'creating'
          ? 'Connecting'
          : status === 'reconnecting'
            ? 'Reconnecting'
            : status === 'disconnected'
              ? 'Offline'
              : status === 'error'
                ? 'Error'
                : '';

  return (
    <header
      className={`sticky top-0 z-30 border-b border-[#2A2421]/8 bg-[#FAF6F0]/88 backdrop-blur-md ${
        compact ? 'px-3 py-2 sm:px-5' : 'px-4 py-3 sm:px-6'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
        {/* Brand */}
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex items-center gap-2.5 rounded-xl text-left transition hover:opacity-85 cursor-pointer"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D96548] text-white shadow-sm transition group-hover:scale-105">
            <span className="font-display text-lg font-bold leading-none">?</span>
          </div>
          <div className="hidden sm:block">
            <div className="font-display text-lg font-bold leading-tight text-[#2A2421]">
              Who’s That?
            </div>
            {!compact && (
              <div className="text-[11px] font-medium tracking-wide text-[#6E6259]">
                Cozy Guess Who for two
              </div>
            )}
          </div>
        </button>

        {/* Center room chip */}
        {roomCode && (
          <div className="flex items-center gap-1.5 rounded-full border border-[#2A2421]/10 bg-white/90 px-2.5 py-1 shadow-xs">
            <span className={`h-2 w-2 rounded-full ${dotColor}`} />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6259] hidden xs:inline">
              {statusLabel}
            </span>
            <span className="h-3 w-px bg-[#2A2421]/12 hidden xs:inline" />
            <span className="font-mono text-xs font-bold tracking-widest text-[#2A2421]">
              {roomCode}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              title="Copy invite link"
              className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[#6E6259] transition hover:bg-[#F2EAE0] hover:text-[#2A2421] cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
        )}

        {/* Right actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {showDecksButton && onOpenDecks && (
            <button
              type="button"
              onClick={onOpenDecks}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2421]/10 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-[#D96548]" />
              <span>Decks</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2A2421]/10 bg-white/90 text-[#6E6259] transition hover:bg-[#F2EAE0] hover:text-[#2A2421] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              title="Leave"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2421]/10 bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-[#6E6259] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
