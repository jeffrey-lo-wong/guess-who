import { useState } from 'react';
import {
  ClipboardList,
  History,
  Plus,
  Trash2,
  X,
  Trophy,
  Check,
  HelpCircle,
  StickyNote,
} from 'lucide-react';
import type { ClueAnswer, ClueLogEntry, MatchRecord, PlayerRole } from '../types';

interface ClueLogPanelProps {
  entries: ClueLogEntry[];
  history: MatchRecord[];
  myRole: PlayerRole;
  myName: string;
  partnerName: string;
  round: number;
  onAddEntry: (text: string, answer: ClueAnswer, askedBy: 'me' | 'partner' | 'note') => void;
  onDeleteEntry: (id: string) => void;
  onCloseMobile?: () => void;
  isSandbox?: boolean;
}

const ANSWER_STYLES: Record<
  ClueAnswer,
  { label: string; badge: string; activeBtn: string; icon: React.ReactNode }
> = {
  yes: {
    label: 'YES',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    activeBtn: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    icon: <Check className="h-3 w-3" />,
  },
  no: {
    label: 'NO',
    badge: 'bg-rose-100 text-rose-800 border-rose-200',
    activeBtn: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    icon: <X className="h-3 w-3" />,
  },
  unsure: {
    label: '?',
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    activeBtn: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    icon: <HelpCircle className="h-3 w-3" />,
  },
  note: {
    label: 'NOTE',
    badge: 'bg-stone-100 text-stone-700 border-stone-200',
    activeBtn: 'bg-[#2A2421] text-white border-[#2A2421] shadow-xs',
    icon: <StickyNote className="h-3 w-3" />,
  },
};

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function ClueLogPanel({
  entries,
  history,
  myRole,
  myName,
  partnerName,
  round,
  onAddEntry,
  onDeleteEntry,
  onCloseMobile,
  isSandbox = false,
}: ClueLogPanelProps) {
  const [tab, setTab] = useState<'clues' | 'history'>('clues');
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<ClueAnswer>('yes');
  const [askedBy, setAskedBy] = useState<'me' | 'partner' | 'note'>('me');

  const roundEntries = entries.filter((e) => e.round === round);
  const olderEntries = entries.filter((e) => e.round !== round);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    onAddEntry(cleaned, answer, askedBy);
    setText('');
  };

  const labelForRole = (entry: ClueLogEntry) => {
    if (entry.askedByRole === 'note') return 'Note';
    if (isSandbox) return entry.askedBy === 'me' ? 'You' : 'Partner';
    return entry.askedByRole === myRole ? myName || 'You' : partnerName || 'Partner';
  };

  return (
    <div className="flex h-full flex-col bg-[#FFFDF9] border-l border-[#2A2421]/10">
      {/* Tabs header */}
      <div className="flex items-center justify-between border-b border-[#2A2421]/8 px-3 py-2.5">
        <div className="flex flex-1 gap-1 rounded-xl bg-[#F2EAE0] p-1">
          <button
            type="button"
            onClick={() => setTab('clues')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              tab === 'clues'
                ? 'bg-white text-[#2A2421] shadow-xs'
                : 'text-[#6E6259] hover:text-[#2A2421]'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#D96548]" />
            <span>Log</span>
            {roundEntries.length > 0 && (
              <span className="rounded-full bg-[#D96548]/12 px-1.5 text-[10px] font-bold text-[#D96548]">
                {roundEntries.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              tab === 'history'
                ? 'bg-white text-[#2A2421] shadow-xs'
                : 'text-[#6E6259] hover:text-[#2A2421]'
            }`}
          >
            <History className="h-3.5 w-3.5 text-[#5E8068]" />
            <span>History</span>
            {history.length > 0 && (
              <span className="rounded-full bg-[#5E8068]/12 px-1.5 text-[10px] font-bold text-[#5E8068]">
                {history.length}
              </span>
            )}
          </button>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="ml-2 flex h-8 w-8 items-center justify-center rounded-xl text-[#6E6259] hover:bg-[#F2EAE0] cursor-pointer lg:hidden"
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {tab === 'clues' ? (
        <>
          {/* Quick-add form for voice play */}
          <form onSubmit={handleSubmit} className="border-b border-[#2A2421]/8 bg-[#FAF6F0]/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
                Jot down a clue
              </span>
              {!isSandbox && (
                <span className="text-[10px] font-medium text-[#6E6259]">Synced live</span>
              )}
            </div>

            {/* Who asked */}
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F2EAE0]/80 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setAskedBy('me')}
                className={`truncate rounded-md py-1 px-1.5 transition cursor-pointer ${
                  askedBy === 'me'
                    ? 'bg-white text-[#2A2421] shadow-2xs'
                    : 'text-[#6E6259] hover:text-[#2A2421]'
                }`}
              >
                I asked
              </button>
              <button
                type="button"
                onClick={() => setAskedBy('partner')}
                className={`truncate rounded-md py-1 px-1.5 transition cursor-pointer ${
                  askedBy === 'partner'
                    ? 'bg-white text-[#2A2421] shadow-2xs'
                    : 'text-[#6E6259] hover:text-[#2A2421]'
                }`}
              >
                {partnerName ? `${partnerName.split(' ')[0]} asked` : 'Partner'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAskedBy('note');
                  setAnswer('note');
                }}
                className={`truncate rounded-md py-1 px-1.5 transition cursor-pointer ${
                  askedBy === 'note'
                    ? 'bg-white text-[#2A2421] shadow-2xs'
                    : 'text-[#6E6259] hover:text-[#2A2421]'
                }`}
              >
                Note
              </button>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder='e.g. "Wears glasses?" or "Same city?"'
                className="min-w-0 flex-1 rounded-xl border border-[#2A2421]/12 bg-white px-3 py-2 text-xs text-[#2A2421] placeholder:text-[#6E6259]/60 focus:border-[#D96548] focus:outline-none focus:ring-2 focus:ring-[#D96548]/15"
              />
              <button
                type="submit"
                disabled={!text.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D96548] text-white shadow-xs transition hover:bg-[#BA4E34] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                title="Add to log"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Answer chips */}
            <div className="grid grid-cols-4 gap-1">
              {(['yes', 'no', 'unsure', 'note'] as ClueAnswer[]).map((ans) => {
                const cfg = ANSWER_STYLES[ans];
                const isActive = answer === ans;
                return (
                  <button
                    key={ans}
                    type="button"
                    onClick={() => setAnswer(ans)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1 text-[10px] font-bold tracking-wider transition cursor-pointer ${
                      isActive
                        ? cfg.activeBtn
                        : 'border-[#2A2421]/10 bg-white text-[#6E6259] hover:bg-[#F2EAE0]'
                    }`}
                  >
                    {cfg.icon}
                    <span>{cfg.label}</span>
                  </button>
                );
              })}
            </div>
          </form>

          {/* Entries list */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {roundEntries.length === 0 && olderEntries.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2EAE0] text-[#6E6259]">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-[#2A2421]">No clues logged yet</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#6E6259]">
                  Chat over voice and jot down questions & answers here so you both keep track!
                </p>
              </div>
            ) : (
              <>
                {roundEntries.map((entry) => {
                  const style = ANSWER_STYLES[entry.answer];
                  const isMine = entry.askedByRole === myRole;
                  return (
                    <div
                      key={entry.id}
                      className="group animate-pop-in rounded-xl border border-[#2A2421]/8 bg-white p-2.5 shadow-2xs transition hover:border-[#2A2421]/16"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider ${
                                entry.askedByRole === 'note'
                                  ? 'text-stone-500'
                                  : isMine
                                    ? 'text-[#D96548]'
                                    : 'text-[#4E6E81]'
                              }`}
                            >
                              {labelForRole(entry)}
                            </span>
                            <span className="text-[10px] text-[#6E6259]/50">
                              {formatTime(entry.timestamp)}
                            </span>
                          </div>
                          <p className="text-xs leading-snug font-medium text-[#2A2421] break-words">
                            {entry.text}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span
                            className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wider ${style.badge}`}
                          >
                            {style.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            title="Delete entry"
                            className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-[#6E6259]/60 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {olderEntries.length > 0 && (
                  <div className="pt-2">
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6E6259]/60">
                      Previous rounds
                    </div>
                    <div className="space-y-1.5 opacity-70">
                      {olderEntries.slice(0, 10).map((entry) => {
                        const style = ANSWER_STYLES[entry.answer];
                        return (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#2A2421]/6 bg-[#FAF6F0] px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="truncate text-[#2A2421]">
                              <span className="font-semibold text-[#6E6259]">R{entry.round}:</span>{' '}
                              {entry.text}
                            </span>
                            <span className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${style.badge}`}>
                              {style.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      ) : (
        /* Match history tab */
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2EAE0] text-[#6E6259]">
                <Trophy className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-[#2A2421]">No matches recorded yet</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#6E6259]">
                Every finished round is saved here with secret cards, winners, and clue counts.
              </p>
            </div>
          ) : (
            history.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#2A2421]/8 bg-white p-3 shadow-2xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E6A94C]/20 px-2 py-0.5 text-[10px] font-bold text-[#7A500B]">
                    <Trophy className="h-3 w-3" />
                    {m.winnerName} won
                  </span>
                  <span className="text-[10px] text-[#6E6259]">
                    {formatDate(m.endedAt)} · {formatTime(m.endedAt)}
                  </span>
                </div>
                <div className="text-[11px] font-semibold text-[#6E6259]">
                  Round {m.round} · {m.deckName}
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#FAF6F0] p-2 text-[11px]">
                  <div>
                    <div className="text-[10px] text-[#6E6259]">{m.hostName}</div>
                    <div className="truncate font-bold text-[#2A2421]">{m.hostSecretName}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#6E6259]">{m.guestName}</div>
                    <div className="truncate font-bold text-[#2A2421]">{m.guestSecretName}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#6E6259]">
                  <span>
                    {m.reason === 'correct_guess'
                      ? 'Guessed correctly'
                      : m.reason === 'wrong_guess'
                        ? 'Wrong final guess'
                        : 'Conceded'}
                  </span>
                  <span>{m.cluesCount} clues logged</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
