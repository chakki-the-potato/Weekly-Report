import { isRoomCode, normalizeRoomCode } from './protocol';

const PLAYER_KEY = 'weekly-report.versus.player';
const ROOM_KEY = 'weekly-report.versus.room';
const ROOM_PARAM = 'room';

export function playerId(): string {
  const stored = localStorage.getItem(PLAYER_KEY);
  if (stored !== null && stored !== '') {
    return stored;
  }
  const created = crypto.randomUUID();
  localStorage.setItem(PLAYER_KEY, created);
  return created;
}

export function rememberRoom(code: string): void {
  sessionStorage.setItem(ROOM_KEY, code);
}

export function rememberedRoom(): string | null {
  const stored = sessionStorage.getItem(ROOM_KEY);
  return stored !== null && isRoomCode(stored) ? stored : null;
}

export function forgetRoom(): void {
  sessionStorage.removeItem(ROOM_KEY);
}

export function takeRoomFromUrl(): string | null {
  const url = new URL(window.location.href);
  const raw = url.searchParams.get(ROOM_PARAM);
  if (raw === null) {
    return null;
  }
  url.searchParams.delete(ROOM_PARAM);
  history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`);
  return normalizeRoomCode(raw);
}

export function roomLink(code: string): string {
  return `${window.location.origin}/?${ROOM_PARAM}=${code}`;
}
