import { isRoomCode } from './protocol';
import { readRoomCode, withoutRoom } from './room-link';

const PLAYER_KEY = 'weekly-report.versus.player';
const ROOM_KEY = 'weekly-report.versus.room';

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
  const { pathname, search, hash } = window.location;
  const code = readRoomCode(search);
  if (code !== null) {
    history.replaceState(history.state, '', `${pathname}${withoutRoom(search)}${hash}`);
  }
  return code;
}
