import { Crosshair, RotateCcw, Star } from 'lucide-react';
import type { CardItem } from '../types';
import { getInitials, getPalette } from '../utils/avatars';

interface AvatarCardProps {
  card: CardItem;
  flipped?: boolean;
  isSecret?: boolean;
  guessMode?: boolean;
  pickMode?: boolean;
  selected?: boolean;
  dimMode?: 'flip' | 'dim';
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  disabled?: boolean;
}

export function AvatarCard({
  card,
  flipped = false,
  isSecret = false,
  guessMode = false,
  pickMode = false,
  selected = false,
  dimMode = 'flip',
  size = 'md',
  onClick,
  disabled = false,
}: AvatarCardProps) {
  const palette = getPalette(card.name, card.colorIndex);
  const initials = getInitials(card.name);

  const aspectClass = size === 'sm' ? 'aspect-[4/5]' : size === 'lg' ? 'aspect-[4/5]' : 'aspect-[4/4.9]';
  const initialsClass =
    size === 'sm'
      ? 'text-xl sm:text-2xl'
      : size === 'lg'
        ? 'text-4xl sm:text-5xl'
        : 'text-2xl sm:text-3xl';
  const nameClass =
    size === 'sm'
      ? 'text-xs'
      : size === 'lg'
        ? 'text-base sm:text-lg'
        : 'text-xs sm:text-sm';

  const useRealFlip = dimMode === 'flip';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${card.name}${flipped ? ' (eliminated)' : ''}${isSecret ? ' (your secret card)' : ''}`}
      className={`card-perspective group relative w-full ${aspectClass} rounded-2xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D96548] ${
        disabled ? 'cursor-default' : 'cursor-pointer'
      }`}
    >
      <div className={`card-flipper h-full w-full ${useRealFlip && flipped ? 'is-flipped' : ''}`}>
        {/* Front Face */}
        <div
          className={`card-face flex flex-col overflow-hidden rounded-2xl border-2 bg-white paper-shadow transition-all duration-200 ${
            selected || isSecret
              ? 'border-[#D96548] ring-2 ring-[#D96548]/30'
              : guessMode
                ? 'border-amber-400 hover:border-[#D96548] hover:shadow-lg hover:-translate-y-0.5'
                : pickMode
                  ? 'border-[#2A2421]/10 hover:border-[#5E8068] hover:shadow-lg hover:-translate-y-0.5'
                  : 'border-[#2A2421]/8 group-hover:border-[#2A2421]/20 group-hover:-translate-y-0.5'
          } ${!useRealFlip && flipped ? 'opacity-35 grayscale scale-[0.97]' : ''}`}
        >
          {/* Portrait area */}
          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden"
            style={{ backgroundColor: palette.bg }}
          >
            {card.imageUrl ? (
              <img
                src={card.imageUrl}
                alt={card.name}
                loading="lazy"
                draggable={false}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <>
                {/* Subtle tabletop polka-dot/arc pattern */}
                <div
                  className="pointer-events-none absolute inset-0 opacity-70"
                  style={{
                    backgroundImage: `radial-gradient(${palette.pattern} 1.5px, transparent 1.5px)`,
                    backgroundSize: '12px 12px',
                  }}
                />
                {/* Soft circle avatar badge */}
                <div
                  className="relative flex h-[62%] aspect-square items-center justify-center rounded-full border-2 shadow-inner transition-transform duration-200 group-hover:scale-105"
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderColor: palette.ring,
                    color: palette.text,
                  }}
                >
                  <span className={`font-display font-bold tracking-tight ${initialsClass}`}>
                    {initials}
                  </span>
                </div>
              </>
            )}

            {/* Secret indicator */}
            {isSecret && (
              <div className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-[#D96548] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                <Star className="h-2.5 w-2.5 fill-current" />
                <span>You</span>
              </div>
            )}

            {/* Guess target hover badge */}
            {guessMode && !flipped && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#D96548]/0 transition group-hover:bg-[#D96548]/18">
                <div className="flex scale-90 items-center gap-1 rounded-full bg-[#D96548] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white opacity-90 shadow-md transition group-hover:scale-100 group-hover:opacity-100">
                  <Crosshair className="h-3 w-3" />
                  <span>Guess</span>
                </div>
              </div>
            )}

            {/* Dim-mode eliminated overlay */}
            {!useRealFlip && flipped && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#2A2421]/15">
                <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2A2421]">
                  Out
                </span>
              </div>
            )}
          </div>

          {/* Nameplate */}
          <div className="flex items-center justify-center border-t border-[#2A2421]/6 bg-white px-2 py-2 sm:py-2.5">
            <span
              className={`truncate text-center font-bold tracking-tight text-[#2A2421] ${nameClass}`}
              title={card.name}
            >
              {card.name}
            </span>
          </div>
        </div>

        {/* Back Face (Eliminated / Flipped Down) */}
        {useRealFlip && (
          <div className="card-face card-back flex flex-col items-center justify-center rounded-2xl border-2 border-[#2A2421]/12 bg-[#EAE1D4] p-2 paper-shadow transition hover:bg-[#E4D9C9]">
            <div
              className="pointer-events-none absolute inset-1.5 rounded-xl border border-dashed border-[#2A2421]/15"
            />
            <RotateCcw className="mb-1 h-4 w-4 text-[#6E6259]/70 transition group-hover:rotate-[-25deg] group-hover:text-[#2A2421]" />
            <span className="max-w-full truncate px-1 text-center text-[11px] font-semibold text-[#6E6259] line-through decoration-[#6E6259]/50">
              {card.name}
            </span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-widest text-[#6E6259]/60">
              Tap to undo
            </span>
          </div>
        )}
      </div>
    </button>
  );
}
