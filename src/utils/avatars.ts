export interface AvatarPalette {
  bg: string;
  accent: string;
  text: string;
  ring: string;
  pattern: string;
}

/** Cozy, high-contrast tabletop palette for cards without photos */
export const AVATAR_PALETTES: AvatarPalette[] = [
  { bg: '#F7E1D7', accent: '#D96548', text: '#6D2E1E', ring: '#EBA996', pattern: 'rgba(217, 101, 72, 0.14)' },
  { bg: '#DCEAE0', accent: '#5E8068', text: '#264230', ring: '#9FC0A8', pattern: 'rgba(94, 128, 104, 0.14)' },
  { bg: '#F8ECD1', accent: '#D4922B', text: '#61410D', ring: '#E9C885', pattern: 'rgba(212, 146, 43, 0.14)' },
  { bg: '#DAE6EC', accent: '#4E6E81', text: '#223A49', ring: '#9EB8C7', pattern: 'rgba(78, 110, 129, 0.14)' },
  { bg: '#ECE0E8', accent: '#855A72', text: '#47283A', ring: '#C4A3B6', pattern: 'rgba(133, 90, 114, 0.14)' },
  { bg: '#F6E4CF', accent: '#C66D3D', text: '#5B2E15', ring: '#E3B291', pattern: 'rgba(198, 109, 61, 0.14)' },
  { bg: '#E2E9DC', accent: '#6B8250', text: '#324220', ring: '#B0C497', pattern: 'rgba(107, 130, 80, 0.14)' },
  { bg: '#E8E2F0', accent: '#6E6396', text: '#332C52', ring: '#B3AAD1', pattern: 'rgba(110, 99, 150, 0.14)' },
  { bg: '#F5DFDF', accent: '#BA5656', text: '#572020', ring: '#DFA3A3', pattern: 'rgba(186, 86, 86, 0.14)' },
  { bg: '#D9EAE7', accent: '#467D76', text: '#1C423E', ring: '#9AC2BC', pattern: 'rgba(70, 125, 118, 0.14)' },
];

export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getPalette(name: string, colorIndex?: number): AvatarPalette {
  const idx =
    typeof colorIndex === 'number' && colorIndex >= 0
      ? colorIndex % AVATAR_PALETTES.length
      : hashString(name.trim().toLowerCase()) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
