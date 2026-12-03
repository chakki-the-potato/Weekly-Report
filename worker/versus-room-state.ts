import {
  COUNTDOWN_MS,
  MAX_PHOTO_DATA_URL_LENGTH,
  MAX_PLAY_EVENTS,
  MAX_PLAY_MESSAGE_CHARS,
  MAX_PLAYER_NAME_LENGTH,
  MAX_PLAYER_PHOTOS,
  ROOM_IDLE_LIMIT_MS,
  type ClientMessage,
  type PauseReason,
  type PlayMessage,
  type RoomError,
  type RoomPhase,
  type RoomView,
  type Seat,
  type ServerMessage,
} from '../src/versus/protocol';

export interface StoredPlayer {
  readonly playerId: string;
  readonly seat: Seat;
  readonly name: string;
  readonly photos: readonly string[];
  readonly ready: boolean;
  readonly away: boolean;
  readonly rematch: boolean;
}

export interface RoomState {
  readonly initialized: boolean;
  readonly phase: RoomPhase;
  readonly seed: number;
  readonly winner: Seat | null;
  readonly players: readonly StoredPlayer[];
  readonly emptySince: number | null;
}

export type Recipient = 'all' | 'sender' | Seat;

export interface Outgoing {
  readonly to: Recipient;
  readonly message: ServerMessage;
}

export interface MessageContext {
  readonly senderId: string | null;
  readonly otherIds: ReadonlySet<string>;
  readonly seed: number;
}

export interface RoomTransition {
  readonly state: RoomState;
  readonly outgoing: readonly Outgoing[];
  readonly persist: boolean;
  readonly joinedPlayerId: string | null;
  readonly closeSender: boolean;
  readonly closeAll: boolean;
}

interface PresenceResult {
  readonly state: RoomState;
  readonly events: readonly ServerMessage[];
}

const SEATS: readonly Seat[] = [0, 1];
const MAX_PLAYERS = 2;
const MIN_ATTACK_LEVEL = 1;
const MAX_ATTACK_LEVEL = 5;
const MAX_PLAYER_ID_LENGTH = 64;
const PHOTO_DATA_URL_PREFIX = 'data:image/';

export const UNINITIALIZED_ROOM: RoomState = {
  initialized: false,
  phase: 'lobby',
  seed: 0,
  winner: null,
  players: [],
  emptySince: null,
};

export function createRoomState(now: number): RoomState {
  return { ...UNINITIALIZED_ROOM, initialized: true, emptySince: now };
}

function otherSeat(seat: Seat): Seat {
  return seat === 0 ? 1 : 0;
}

function result(state: RoomState, outgoing: readonly Outgoing[], persist: boolean): RoomTransition {
  return { state, outgoing, persist, joinedPlayerId: null, closeSender: false, closeAll: false };
}

function unchanged(state: RoomState): RoomTransition {
  return result(state, [], false);
}

function rejected(state: RoomState, error: RoomError, closeSender: boolean): RoomTransition {
  return { ...result(state, [{ to: 'sender', message: { type: 'error', error } }], false), closeSender };
}

function toAll(messages: readonly ServerMessage[]): readonly Outgoing[] {
  return messages.map((message: ServerMessage): Outgoing => ({ to: 'all', message }));
}

export function roomView(state: RoomState, connected: ReadonlySet<string>): RoomView {
  return {
    phase: state.phase,
    seed: state.seed,
    winner: state.winner,
    players: state.players.map((player: StoredPlayer) => ({
      seat: player.seat,
      name: player.name,
      photos: player.photos,
      ready: player.ready,
      connected: connected.has(player.playerId),
      away: player.away,
      rematch: player.rematch,
    })),
  };
}

function roomMessage(state: RoomState, connected: ReadonlySet<string>): ServerMessage {
  return { type: 'room', room: roomView(state, connected) };
}

function withId(ids: ReadonlySet<string>, id: string): ReadonlySet<string> {
  return new Set([...ids, id]);
}

function cleanName(name: string): string {
  return name.trim().slice(0, MAX_PLAYER_NAME_LENGTH);
}

function updatePlayer(state: RoomState, playerId: string, change: Partial<StoredPlayer>): RoomState {
  return {
    ...state,
    players: state.players.map((player: StoredPlayer) => (player.playerId === playerId ? { ...player, ...change } : player)),
  };
}

function allPresent(state: RoomState, connected: ReadonlySet<string>): boolean {
  return (
    state.players.length === MAX_PLAYERS &&
    state.players.every((player: StoredPlayer) => connected.has(player.playerId) && !player.away)
  );
}

function resolvePresence(state: RoomState, connected: ReadonlySet<string>): PresenceResult {
  if (state.phase === 'playing') {
    const missing = state.players.find((player: StoredPlayer) => player.away || !connected.has(player.playerId));
    if (missing === undefined) {
      return { state, events: [] };
    }
    const reason: PauseReason = missing.away ? 'away' : 'offline';
    return { state: { ...state, phase: 'paused' }, events: [{ type: 'paused', seat: missing.seat, reason }] };
  }
  if (state.phase === 'paused' && allPresent(state, connected)) {
    return { state: { ...state, phase: 'playing' }, events: [{ type: 'resume', countdownMs: COUNTDOWN_MS }] };
  }
  return { state, events: [] };
}

function startGame(state: RoomState, seed: number): PresenceResult {
  return {
    state: {
      ...state,
      phase: 'playing',
      seed,
      winner: null,
      players: state.players.map((player: StoredPlayer) => ({ ...player, rematch: false })),
    },
    events: [{ type: 'start', seed, countdownMs: COUNTDOWN_MS }],
  };
}

function bothConnected(state: RoomState, connected: ReadonlySet<string>, flag: (player: StoredPlayer) => boolean): boolean {
  return (
    state.players.length === MAX_PLAYERS &&
    state.players.every((player: StoredPlayer) => connected.has(player.playerId) && flag(player))
  );
}

function maybeStartFromLobby(state: RoomState, connected: ReadonlySet<string>, seed: number): PresenceResult {
  if (state.phase === 'lobby' && bothConnected(state, connected, (player: StoredPlayer) => player.ready)) {
    return startGame(state, seed);
  }
  return { state, events: [] };
}

function broadcast(state: RoomState, connected: ReadonlySet<string>, events: readonly ServerMessage[]): RoomTransition {
  return result(state, toAll([...events, roomMessage(state, connected)]), true);
}

function applyHello(
  state: RoomState,
  message: Extract<ClientMessage, { type: 'hello' }>,
  context: MessageContext,
): RoomTransition {
  if (context.senderId !== null) {
    return rejected(state, 'bad-message', false);
  }
  if (state.phase === 'closed') {
    return rejected(state, 'closed', true);
  }
  const known = state.players.find((player: StoredPlayer) => player.playerId === message.playerId);
  let joined: StoredPlayer;
  let next: RoomState = state;
  if (known !== undefined) {
    joined = known;
  } else {
    const freeSeat = SEATS.find((seat: Seat) => !state.players.some((player: StoredPlayer) => player.seat === seat));
    if (state.players.length >= MAX_PLAYERS || freeSeat === undefined) {
      return rejected(state, 'full', true);
    }
    joined = {
      playerId: message.playerId,
      seat: freeSeat,
      name: cleanName(message.name),
      photos: [],
      ready: false,
      away: false,
      rematch: false,
    };
    next = {
      ...state,
      players: [...state.players, joined].sort((left: StoredPlayer, right: StoredPlayer) => left.seat - right.seat),
    };
  }
  const connected = withId(context.otherIds, joined.playerId);
  const presence = resolvePresence(next, connected);
  const started = maybeStartFromLobby(presence.state, connected, context.seed);
  const final = started.state;
  const events = [...presence.events, ...started.events];
  const outgoing: Outgoing[] = [
    { to: 'sender', message: { type: 'welcome', seat: joined.seat, room: roomView(final, connected) } },
    ...toAll(events),
    { to: otherSeat(joined.seat), message: roomMessage(final, connected) },
  ];
  return { ...result(final, outgoing, true), joinedPlayerId: joined.playerId };
}

function validPhotos(photos: readonly string[]): boolean {
  return (
    photos.length <= MAX_PLAYER_PHOTOS &&
    photos.every((photo: string) => photo.startsWith(PHOTO_DATA_URL_PREFIX) && photo.length <= MAX_PHOTO_DATA_URL_LENGTH)
  );
}

function applyLeave(state: RoomState, sender: StoredPlayer, connected: ReadonlySet<string>): RoomTransition {
  if (state.phase === 'closed') {
    return { ...unchanged(state), closeSender: true };
  }
  if (state.phase === 'lobby') {
    const next: RoomState = {
      ...state,
      players: state.players.filter((player: StoredPlayer) => player.playerId !== sender.playerId),
    };
    const remaining = new Set([...connected].filter((id: string) => id !== sender.playerId));
    return { ...broadcast(next, remaining, []), closeSender: true };
  }
  const events: ServerMessage[] = state.phase === 'over' ? [] : [{ type: 'over', winner: null }];
  const next: RoomState = { ...state, phase: 'closed', winner: state.phase === 'over' ? state.winner : null };
  return { ...broadcast(next, connected, events), closeAll: true };
}

function applyPlayerMessage(
  state: RoomState,
  message: Exclude<ClientMessage, { type: 'hello' }>,
  sender: StoredPlayer,
  context: MessageContext,
): RoomTransition {
  const connected = withId(context.otherIds, sender.playerId);
  switch (message.type) {
    case 'profile': {
      if (!validPhotos(message.photos)) {
        return rejected(state, 'bad-message', false);
      }
      if (state.phase !== 'lobby') {
        return unchanged(state);
      }
      const next = updatePlayer(state, sender.playerId, { name: cleanName(message.name), photos: [...message.photos] });
      return broadcast(next, connected, []);
    }
    case 'ready': {
      if (state.phase !== 'lobby') {
        return unchanged(state);
      }
      const started = maybeStartFromLobby(updatePlayer(state, sender.playerId, { ready: message.ready }), connected, context.seed);
      return broadcast(started.state, connected, started.events);
    }
    case 'away':
    case 'back': {
      if (state.phase === 'closed') {
        return unchanged(state);
      }
      const presence = resolvePresence(updatePlayer(state, sender.playerId, { away: message.type === 'away' }), connected);
      return broadcast(presence.state, connected, presence.events);
    }
    case 'play': {
      if (state.phase !== 'playing' && state.phase !== 'paused') {
        return unchanged(state);
      }
      const play: ServerMessage = { type: 'play', upTo: message.upTo, events: message.events, sync: message.sync };
      return result(state, [{ to: otherSeat(sender.seat), message: play }], false);
    }
    case 'attack': {
      if (!Number.isInteger(message.level) || message.level < MIN_ATTACK_LEVEL || message.level > MAX_ATTACK_LEVEL) {
        return rejected(state, 'bad-message', false);
      }
      if (state.phase !== 'playing') {
        return unchanged(state);
      }
      return result(state, [{ to: otherSeat(sender.seat), message: { type: 'attack', level: message.level } }], false);
    }
    case 'lost': {
      if (state.phase !== 'playing' && state.phase !== 'paused') {
        return unchanged(state);
      }
      const winner = otherSeat(sender.seat);
      return broadcast({ ...state, phase: 'over', winner }, connected, [{ type: 'over', winner }]);
    }
    case 'rematch': {
      if (state.phase !== 'over') {
        return unchanged(state);
      }
      const marked = updatePlayer(state, sender.playerId, { rematch: true });
      if (bothConnected(marked, connected, (player: StoredPlayer) => player.rematch)) {
        const started = startGame(marked, context.seed);
        return broadcast(started.state, connected, started.events);
      }
      return broadcast(marked, connected, []);
    }
    case 'leave':
      return applyLeave(state, sender, connected);
  }
}

export function applyClientMessage(state: RoomState, message: ClientMessage, context: MessageContext): RoomTransition {
  if (message.type === 'hello') {
    return applyHello(state, message, context);
  }
  const sender = state.players.find((player: StoredPlayer) => player.playerId === context.senderId);
  if (sender === undefined) {
    return rejected(state, 'bad-message', false);
  }
  return applyPlayerMessage(state, message, sender, context);
}

export function rejectBadMessage(state: RoomState): RoomTransition {
  return rejected(state, 'bad-message', false);
}

export function applyDisconnect(state: RoomState, leavingId: string | null, remainingIds: ReadonlySet<string>): RoomTransition {
  const leaving = state.players.find((player: StoredPlayer) => player.playerId === leavingId);
  if (leaving === undefined || remainingIds.has(leaving.playerId) || state.phase === 'closed') {
    return unchanged(state);
  }
  const presence = resolvePresence(state, remainingIds);
  return broadcast(presence.state, remainingIds, presence.events);
}

export function updateOccupancy(state: RoomState, liveSocketCount: number, now: number): RoomState {
  if (!state.initialized) {
    return state;
  }
  if (liveSocketCount === 0 && state.emptySince === null) {
    return { ...state, emptySince: now };
  }
  if (liveSocketCount > 0 && state.emptySince !== null) {
    return { ...state, emptySince: null };
  }
  return state;
}

export function shouldDeleteRoom(state: RoomState, liveSocketCount: number, now: number): boolean {
  return liveSocketCount === 0 && state.emptySince !== null && state.emptySince + ROOM_IDLE_LIMIT_MS <= now;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

function isNumberArray(value: unknown): value is readonly number[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'number' && Number.isFinite(item));
}

function toPlayMessage(record: Record<string, unknown>, rawLength: number): PlayMessage | null {
  const { upTo, events, sync } = record;
  const validUpTo = typeof upTo === 'number' && Number.isInteger(upTo) && upTo >= 0;
  const validEvents = isNumberArray(events) && events.length <= MAX_PLAY_EVENTS;
  const validSync = sync === null || isRecord(sync);
  if (!validUpTo || !validEvents || !validSync || rawLength > MAX_PLAY_MESSAGE_CHARS) {
    return null;
  }
  return { type: 'play', upTo, events, sync: sync as PlayMessage['sync'] };
}

function toClientMessage(record: Record<string, unknown>, rawLength: number): ClientMessage | null {
  switch (record.type) {
    case 'hello':
      return typeof record.playerId === 'string' &&
        record.playerId !== '' &&
        record.playerId.length <= MAX_PLAYER_ID_LENGTH &&
        typeof record.name === 'string'
        ? { type: 'hello', playerId: record.playerId, name: record.name }
        : null;
    case 'profile':
      return typeof record.name === 'string' && isStringArray(record.photos)
        ? { type: 'profile', name: record.name, photos: record.photos }
        : null;
    case 'ready':
      return typeof record.ready === 'boolean' ? { type: 'ready', ready: record.ready } : null;
    case 'play':
      return toPlayMessage(record, rawLength);
    case 'attack':
      return typeof record.level === 'number' ? { type: 'attack', level: record.level } : null;
    case 'away':
    case 'back':
    case 'lost':
    case 'rematch':
    case 'leave':
      return { type: record.type };
    default:
      return null;
  }
}

export function parseClientMessage(raw: string): ClientMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
  return isRecord(parsed) ? toClientMessage(parsed, raw.length) : null;
}
