import { describe, expect, it } from 'vitest';
import {
  COUNTDOWN_MS,
  MAX_PLAY_EVENTS,
  MAX_PLAY_MESSAGE_CHARS,
  ROOM_IDLE_LIMIT_MS,
  type ClientMessage,
  type PlayMessage,
  type ServerMessage,
} from '../src/versus/protocol';
import {
  applyClientMessage,
  applyDisconnect,
  createRoomState,
  parseClientMessage,
  shouldDeleteRoom,
  updateOccupancy,
  type RoomState,
  type RoomTransition,
} from '../worker/versus-room-state';

const NOW = 1_800_000_000_000;
const SEED = 424242;
const REMATCH_SEED = 777;
const ALICE = 'alice-id';
const BOB = 'bob-id';
const CAROL = 'carol-id';

function send(state: RoomState, senderId: string | null, otherIds: readonly string[], message: ClientMessage, seed: number = SEED): RoomTransition {
  return applyClientMessage(state, message, { senderId, otherIds: new Set(otherIds), seed });
}

function hello(state: RoomState, playerId: string, otherIds: readonly string[], name: string = playerId): RoomTransition {
  return send(state, null, otherIds, { type: 'hello', playerId, name });
}

function messagesOf(transition: RoomTransition): readonly ServerMessage[] {
  return transition.outgoing.map((outgoing) => outgoing.message);
}

function lobbyWithTwo(): RoomState {
  const first = hello(createRoomState(NOW), ALICE, []);
  return hello(first.state, BOB, [ALICE]).state;
}

function playing(): RoomState {
  const aliceReady = send(lobbyWithTwo(), ALICE, [BOB], { type: 'ready', ready: true });
  return send(aliceReady.state, BOB, [ALICE], { type: 'ready', ready: true }).state;
}

describe('versus room joining', () => {
  it('seats the first player at 0 and welcomes them with a trimmed name', () => {
    const joined = hello(createRoomState(NOW), ALICE, [], `  ${'a'.repeat(40)}  `);
    expect(joined.joinedPlayerId).toBe(ALICE);
    expect(joined.persist).toBe(true);
    const welcome = joined.outgoing[0];
    expect(welcome.to).toBe('sender');
    expect(welcome.message).toMatchObject({ type: 'welcome', seat: 0 });
    expect(joined.state.players[0].name).toHaveLength(30);
  });

  it('seats the second player at 1 and tells the first about them', () => {
    const second = hello(hello(createRoomState(NOW), ALICE, []).state, BOB, [ALICE]);
    expect(second.outgoing[0].message).toMatchObject({ type: 'welcome', seat: 1 });
    const toAlice = second.outgoing.find((outgoing) => outgoing.to === 0);
    expect(toAlice?.message.type).toBe('room');
    if (toAlice?.message.type === 'room') {
      expect(toAlice.message.room.players.map((player) => player.connected)).toEqual([true, true]);
    }
  });

  it('rejects a third player as full and closes the socket', () => {
    const third = hello(lobbyWithTwo(), CAROL, [ALICE, BOB]);
    expect(messagesOf(third)).toEqual([{ type: 'error', error: 'full' }]);
    expect(third.closeSender).toBe(true);
    expect(third.joinedPlayerId).toBeNull();
    expect(third.state.players).toHaveLength(2);
  });

  it('gives a returning playerId its old seat back', () => {
    const rejoin = hello(lobbyWithTwo(), ALICE, [BOB], 'new name');
    expect(rejoin.joinedPlayerId).toBe(ALICE);
    expect(rejoin.outgoing[0].message).toMatchObject({ type: 'welcome', seat: 0 });
    expect(rejoin.state.players).toHaveLength(2);
  });

  it('rejects any hello once the room is closed', () => {
    const closed: RoomState = { ...lobbyWithTwo(), phase: 'closed' };
    const attempt = hello(closed, ALICE, []);
    expect(messagesOf(attempt)).toEqual([{ type: 'error', error: 'closed' }]);
    expect(attempt.closeSender).toBe(true);
  });

  it('answers a message before hello with bad-message without closing', () => {
    const early = send(createRoomState(NOW), null, [], { type: 'ready', ready: true });
    expect(messagesOf(early)).toEqual([{ type: 'error', error: 'bad-message' }]);
    expect(early.closeSender).toBe(false);
  });
});

describe('versus room game flow', () => {
  it('starts with the given seed once both connected players are ready', () => {
    const aliceReady = send(lobbyWithTwo(), ALICE, [BOB], { type: 'ready', ready: true });
    expect(aliceReady.state.phase).toBe('lobby');
    const started = send(aliceReady.state, BOB, [ALICE], { type: 'ready', ready: true });
    expect(started.state.phase).toBe('playing');
    expect(started.state.seed).toBe(SEED);
    expect(started.state.winner).toBeNull();
    expect(messagesOf(started)[0]).toEqual({ type: 'start', seed: SEED, countdownMs: COUNTDOWN_MS });
    expect(messagesOf(started)[1].type).toBe('room');
  });

  it('does not start while the other ready player is offline', () => {
    const aliceReady = send(lobbyWithTwo(), ALICE, [BOB], { type: 'ready', ready: true });
    const bobAlone = send(aliceReady.state, BOB, [], { type: 'ready', ready: true });
    expect(bobAlone.state.phase).toBe('lobby');
  });

  it('pauses when a player goes away and resumes when they come back', () => {
    const away = send(playing(), ALICE, [BOB], { type: 'away' });
    expect(away.state.phase).toBe('paused');
    expect(messagesOf(away)[0]).toEqual({ type: 'paused', seat: 0, reason: 'away' });
    const back = send(away.state, ALICE, [BOB], { type: 'back' });
    expect(back.state.phase).toBe('playing');
    expect(messagesOf(back)[0]).toEqual({ type: 'resume', countdownMs: COUNTDOWN_MS });
  });

  it('pauses as offline when a player disconnects mid-game and resumes on rejoin', () => {
    const offline = applyDisconnect(playing(), BOB, new Set([ALICE]));
    expect(offline.state.phase).toBe('paused');
    expect(messagesOf(offline)[0]).toEqual({ type: 'paused', seat: 1, reason: 'offline' });
    const rejoin = hello(offline.state, BOB, [ALICE]);
    expect(rejoin.state.phase).toBe('playing');
    expect(messagesOf(rejoin)).toContainEqual({ type: 'resume', countdownMs: COUNTDOWN_MS });
  });

  it('ignores the close of a socket replaced by the same player', () => {
    const replaced = applyDisconnect(playing(), BOB, new Set([ALICE, BOB]));
    expect(replaced.state.phase).toBe('playing');
    expect(replaced.outgoing).toEqual([]);
  });

  it('relays play and attack to the other seat without persisting', () => {
    const play: PlayMessage = { type: 'play', upTo: 24, events: [1, 3, 120, 66, 1], sync: null };
    const relayed = send(playing(), ALICE, [BOB], play);
    expect(relayed.persist).toBe(false);
    expect(relayed.outgoing).toEqual([{ to: 1, message: play }]);
    const attack = send(playing(), BOB, [ALICE], { type: 'attack', level: 3 });
    expect(attack.persist).toBe(false);
    expect(attack.outgoing).toEqual([{ to: 0, message: { type: 'attack', level: 3 } }]);
    const tooStrong = send(playing(), BOB, [ALICE], { type: 'attack', level: 6 });
    expect(messagesOf(tooStrong)).toEqual([{ type: 'error', error: 'bad-message' }]);
  });

  it('relays play while paused and ignores it outside a match', () => {
    const play: PlayMessage = { type: 'play', upTo: 0, events: [], sync: null };
    const paused = send(playing(), ALICE, [BOB], { type: 'away' }).state;
    expect(send(paused, BOB, [ALICE], play).outgoing).toEqual([{ to: 0, message: play }]);
    const lobby = send(lobbyWithTwo(), ALICE, [BOB], play);
    expect(lobby.outgoing).toEqual([]);
    expect(lobby.persist).toBe(false);
  });

  it('ends the game with the other seat as winner when a player loses', () => {
    const lost = send(playing(), ALICE, [BOB], { type: 'lost' });
    expect(lost.state.phase).toBe('over');
    expect(lost.state.winner).toBe(1);
    expect(messagesOf(lost)[0]).toEqual({ type: 'over', winner: 1 });
  });

  it('starts a new game with a new seed when both ask for a rematch', () => {
    const over = send(playing(), ALICE, [BOB], { type: 'lost' }).state;
    const first = send(over, ALICE, [BOB], { type: 'rematch' }, REMATCH_SEED);
    expect(first.state.phase).toBe('over');
    const both = send(first.state, BOB, [ALICE], { type: 'rematch' }, REMATCH_SEED);
    expect(both.state.phase).toBe('playing');
    expect(both.state.seed).toBe(REMATCH_SEED);
    expect(both.state.winner).toBeNull();
    expect(both.state.players.every((player) => !player.rematch)).toBe(true);
    expect(messagesOf(both)[0]).toEqual({ type: 'start', seed: REMATCH_SEED, countdownMs: COUNTDOWN_MS });
  });

  it('rejects a profile with a photo that is not an image data url', () => {
    const bad = send(lobbyWithTwo(), ALICE, [BOB], { type: 'profile', name: 'A', photos: ['https://example.com/a.png'] });
    expect(messagesOf(bad)).toEqual([{ type: 'error', error: 'bad-message' }]);
    expect(bad.closeSender).toBe(false);
    const good = send(lobbyWithTwo(), ALICE, [BOB], { type: 'profile', name: ' A ', photos: ['data:image/png;base64,AA'] });
    expect(good.state.players[0]).toMatchObject({ name: 'A', photos: ['data:image/png;base64,AA'] });
  });
});

describe('versus room leaving', () => {
  it('frees the seat when a player leaves the lobby', () => {
    const left = send(lobbyWithTwo(), ALICE, [BOB], { type: 'leave' });
    expect(left.closeSender).toBe(true);
    expect(left.state.players.map((player) => player.playerId)).toEqual([BOB]);
    const carol = hello(left.state, CAROL, [BOB]);
    expect(carol.outgoing[0].message).toMatchObject({ type: 'welcome', seat: 0 });
  });

  it('closes the room with no winner when a player leaves mid-game', () => {
    const left = send(playing(), ALICE, [BOB], { type: 'leave' });
    expect(left.state.phase).toBe('closed');
    expect(left.state.winner).toBeNull();
    expect(left.closeAll).toBe(true);
    expect(messagesOf(left)[0]).toEqual({ type: 'over', winner: null });
    expect(messagesOf(left)[1].type).toBe('room');
  });
});

describe('versus room idle cleanup', () => {
  it('marks the room empty when the last socket goes and clears it on reconnect', () => {
    const occupied: RoomState = { ...createRoomState(NOW), emptySince: null };
    const empty = updateOccupancy(occupied, 0, NOW);
    expect(empty.emptySince).toBe(NOW);
    expect(updateOccupancy(empty, 1, NOW + 1).emptySince).toBeNull();
  });

  it('deletes only an empty room idle for the full limit', () => {
    const empty: RoomState = { ...createRoomState(NOW), emptySince: NOW };
    expect(shouldDeleteRoom(empty, 0, NOW + ROOM_IDLE_LIMIT_MS - 1)).toBe(false);
    expect(shouldDeleteRoom(empty, 0, NOW + ROOM_IDLE_LIMIT_MS)).toBe(true);
    expect(shouldDeleteRoom(empty, 1, NOW + ROOM_IDLE_LIMIT_MS)).toBe(false);
    expect(shouldDeleteRoom({ ...empty, emptySince: null }, 0, NOW + ROOM_IDLE_LIMIT_MS)).toBe(false);
  });
});

describe('parseClientMessage', () => {
  it('parses known messages and rejects malformed ones', () => {
    expect(parseClientMessage('{"type":"hello","playerId":"p","name":"n"}')).toEqual({ type: 'hello', playerId: 'p', name: 'n' });
    expect(parseClientMessage('{"type":"leave"}')).toEqual({ type: 'leave' });
    expect(parseClientMessage('not json')).toBeNull();
    expect(parseClientMessage('{"type":"dance"}')).toBeNull();
    expect(parseClientMessage('{"type":"board","board":[1]}')).toBeNull();
  });

  it('parses a play message and rejects malformed or oversized ones', () => {
    const play = (fields: Record<string, unknown>): string => JSON.stringify({ type: 'play', upTo: 10, events: [2, 3, 4, 5], sync: null, ...fields });
    expect(parseClientMessage(play({}))).toEqual({ type: 'play', upTo: 10, events: [2, 3, 4, 5], sync: null });
    expect(parseClientMessage(play({ sync: { step: 10 } }))).toMatchObject({ type: 'play', sync: { step: 10 } });
    expect(parseClientMessage(play({ upTo: -1 }))).toBeNull();
    expect(parseClientMessage(play({ upTo: 1.5 }))).toBeNull();
    expect(parseClientMessage(play({ events: ['x'] }))).toBeNull();
    expect(parseClientMessage(play({ events: new Array<number>(MAX_PLAY_EVENTS + 1).fill(0) }))).toBeNull();
    expect(parseClientMessage(play({ events: new Array<number>(MAX_PLAY_EVENTS).fill(0) }))).not.toBeNull();
    expect(parseClientMessage(play({ sync: [1] }))).toBeNull();
    expect(parseClientMessage(play({ sync: 'x' }))).toBeNull();
    expect(parseClientMessage(play({ sync: { pad: 'a'.repeat(MAX_PLAY_MESSAGE_CHARS) } }))).toBeNull();
  });
});
