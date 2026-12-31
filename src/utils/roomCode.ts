const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_PREFIX = 'whosthat-cozy-v1-';

export function generateRoomCode(length = 5): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function sanitizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function roomCodeToPeerId(roomCode: string): string {
  return `${PEER_PREFIX}${sanitizeRoomCode(roomCode)}`;
}

export function getInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', sanitizeRoomCode(roomCode));
  return url.toString();
}

export function getRoomCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (!code) return null;
    const cleaned = sanitizeRoomCode(code);
    return cleaned.length >= 3 ? cleaned : null;
  } catch {
    return null;
  }
}

export function clearRoomCodeFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore
  }
}
