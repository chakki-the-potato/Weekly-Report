import type { GameSync } from '../game/game';

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX_PLAYER_PHOTOS = 6;
export const MAX_PLAYER_NAME_LENGTH = 30;
export const MAX_PHOTO_DATA_URL_LENGTH = 16_000;
export const COUNTDOWN_MS = 3000;
export const ROOM_IDLE_LIMIT_MS = 30 * 60 * 1000;
export const ROOMS_PATH = '/api/versus/rooms';
export const MAX_PLAY_EVENTS = 4000;
export const MAX_PLAY_MESSAGE_CHARS = 64 * 1024;

export type Seat = 0 | 1;

export type RoomPhase = 'lobby' | 'playing' | 'paused' | 'over' | 'closed';

export type PauseReason = 'away' | 'offline';

export type RoomError = 'not-found' | 'full' | 'closed' | 'bad-message';

export interface PlayerInfo {
  readonly seat: Seat;
  readonly name: string;
  readonly photos: readonly string[];
  readonly ready: boolean;
  readonly connected: boolean;
  readonly away: boolean;
  readonly rematch: boolean;
}

export interface RoomView {
  readonly phase: RoomPhase;
  readonly players: readonly PlayerInfo[];
  readonly seed: number;
  readonly winner: Seat | null;
}

export interface PlayMessage {
  readonly type: 'play';
  readonly upTo: number;
  readonly events: readonly number[];
  readonly sync: GameSync | null;
}

export type ClientMessage =
  | { readonly type: 'hello'; readonly playerId: string; readonly name: string }
  | { readonly type: 'profile'; readonly name: string; readonly photos: readonly string[] }
  | { readonly type: 'ready'; readonly ready: boolean }
  | PlayMessage
  | { readonly type: 'attack'; readonly level: number }
  | { readonly type: 'away' }
  | { readonly type: 'back' }
  | { readonly type: 'lost' }
  | { readonly type: 'rematch' }
  | { readonly type: 'leave' };

export type ServerMessage =
  | { readonly type: 'welcome'; readonly seat: Seat; readonly room: RoomView }
  | { readonly type: 'room'; readonly room: RoomView }
  | { readonly type: 'start'; readonly seed: number; readonly countdownMs: number }
  | { readonly type: 'paused'; readonly seat: Seat; readonly reason: PauseReason }
  | { readonly type: 'resume'; readonly countdownMs: number }
  | PlayMessage
  | { readonly type: 'attack'; readonly level: number }
  | { readonly type: 'over'; readonly winner: Seat | null }
  | { readonly type: 'error'; readonly error: RoomError };

export function roomSocketPath(code: string): string {
  return `${ROOMS_PATH}/${code}/socket`;
}

export function isRoomCode(value: string): boolean {
  if (value.length !== ROOM_CODE_LENGTH) {
    return false;
  }
  return [...value].every((char: string) => ROOM_CODE_ALPHABET.includes(char));
}

export function normalizeRoomCode(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase();
}
