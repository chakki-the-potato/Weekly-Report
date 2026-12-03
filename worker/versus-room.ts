import { DurableObject } from 'cloudflare:workers';
import { ROOM_IDLE_LIMIT_MS, type RoomError, type Seat, type ServerMessage } from '../src/versus/protocol';
import {
  UNINITIALIZED_ROOM,
  applyClientMessage,
  applyDisconnect,
  createRoomState,
  parseClientMessage,
  rejectBadMessage,
  shouldDeleteRoom,
  updateOccupancy,
  type Outgoing,
  type RoomState,
  type RoomTransition,
  type StoredPlayer,
} from './versus-room-state';

export const ROOM_INIT_PATH = '/init';

interface SocketAttachment {
  readonly playerId: string;
}

const STATE_KEY = 'room';
const OPEN_READY_STATE = 1;
const CLOSE_NORMAL = 1000;
const STATUS_SWITCHING_PROTOCOLS = 101;
const STATUS_CREATED = 201;
const STATUS_NOT_FOUND = 404;
const STATUS_CONFLICT = 409;
const UPGRADE_HEADER = 'Upgrade';
const WEBSOCKET_UPGRADE = 'websocket';

function attachedPlayerId(socket: WebSocket): string | null {
  const value: unknown = socket.deserializeAttachment();
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const playerId: unknown = (value as Record<string, unknown>).playerId;
  return typeof playerId === 'string' ? playerId : null;
}

function playerIdsOf(sockets: readonly WebSocket[]): ReadonlySet<string> {
  return new Set(sockets.map(attachedPlayerId).filter((id: string | null): id is string => id !== null));
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function send(socket: WebSocket, message: ServerMessage): void {
  socket.send(JSON.stringify(message));
}

function refuse(socket: WebSocket, error: RoomError): void {
  send(socket, { type: 'error', error });
  socket.close(CLOSE_NORMAL, error);
}

export class VersusRoom extends DurableObject<Env> {
  private cached: RoomState | null = null;

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get(UPGRADE_HEADER)?.toLowerCase() === WEBSOCKET_UPGRADE) {
      return this.acceptSocket();
    }
    if (request.method === 'POST' && new URL(request.url).pathname === ROOM_INIT_PATH) {
      return this.initialize();
    }
    return new Response(null, { status: STATUS_NOT_FOUND });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const state = await this.load();
    if (!state.initialized) {
      refuse(socket, 'not-found');
      return;
    }
    const parsed = typeof message === 'string' ? parseClientMessage(message) : null;
    const others = this.liveSockets([socket]);
    const transition =
      parsed === null
        ? rejectBadMessage(state)
        : applyClientMessage(state, parsed, {
            senderId: attachedPlayerId(socket),
            otherIds: playerIdsOf(others),
            seed: randomSeed(),
          });
    const closed: WebSocket[] = [];
    if (transition.joinedPlayerId !== null) {
      socket.serializeAttachment({ playerId: transition.joinedPlayerId } satisfies SocketAttachment);
      for (const stale of others.filter((other: WebSocket) => attachedPlayerId(other) === transition.joinedPlayerId)) {
        stale.serializeAttachment(null);
        stale.close(CLOSE_NORMAL, 'replaced');
        closed.push(stale);
      }
    }
    this.dispatch(socket, transition);
    if (transition.closeSender) {
      socket.close(CLOSE_NORMAL, transition.state.phase);
      closed.push(socket);
    }
    if (transition.closeAll) {
      for (const live of this.liveSockets([])) {
        live.close(CLOSE_NORMAL, transition.state.phase);
        closed.push(live);
      }
    }
    await this.commit(transition, this.liveSockets(closed).length);
  }

  async webSocketClose(socket: WebSocket): Promise<void> {
    await this.handleDeparture(socket);
  }

  async webSocketError(socket: WebSocket): Promise<void> {
    await this.handleDeparture(socket);
  }

  async alarm(): Promise<void> {
    const state = await this.load();
    const now = Date.now();
    const liveCount = this.liveSockets([]).length;
    if (shouldDeleteRoom(state, liveCount, now)) {
      await this.ctx.storage.deleteAll();
      this.cached = null;
      return;
    }
    if (liveCount === 0 && state.emptySince !== null) {
      await this.ctx.storage.setAlarm(state.emptySince + ROOM_IDLE_LIMIT_MS);
    }
  }

  private async initialize(): Promise<Response> {
    const state = await this.load();
    if (state.initialized) {
      return new Response(null, { status: STATUS_CONFLICT });
    }
    const now = Date.now();
    await this.save(createRoomState(now));
    await this.ctx.storage.setAlarm(now + ROOM_IDLE_LIMIT_MS);
    return new Response(null, { status: STATUS_CREATED });
  }

  private async acceptSocket(): Promise<Response> {
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    const state = await this.load();
    if (!state.initialized) {
      refuse(server, 'not-found');
    } else {
      const occupied = updateOccupancy(state, this.liveSockets([]).length, Date.now());
      if (occupied !== state) {
        await this.save(occupied);
      }
    }
    return new Response(null, { status: STATUS_SWITCHING_PROTOCOLS, webSocket: client });
  }

  private async handleDeparture(socket: WebSocket): Promise<void> {
    const state = await this.load();
    if (!state.initialized) {
      return;
    }
    const remaining = this.liveSockets([socket]);
    const transition = applyDisconnect(state, attachedPlayerId(socket), playerIdsOf(remaining));
    this.dispatch(socket, transition);
    await this.commit(transition, remaining.length);
  }

  private async commit(transition: RoomTransition, liveCount: number): Promise<void> {
    const occupied = updateOccupancy(transition.state, liveCount, Date.now());
    if (transition.persist || occupied !== transition.state) {
      await this.save(occupied);
    } else {
      this.cached = occupied;
    }
    if (occupied.emptySince !== null && occupied.emptySince !== transition.state.emptySince) {
      await this.ctx.storage.setAlarm(occupied.emptySince + ROOM_IDLE_LIMIT_MS);
    }
  }

  private dispatch(sender: WebSocket, transition: RoomTransition): void {
    for (const outgoing of transition.outgoing) {
      for (const target of this.recipients(sender, transition.state, outgoing)) {
        send(target, outgoing.message);
      }
    }
  }

  private recipients(sender: WebSocket, state: RoomState, outgoing: Outgoing): readonly WebSocket[] {
    if (outgoing.to === 'sender') {
      return sender.readyState === OPEN_READY_STATE ? [sender] : [];
    }
    const seat: Seat | 'all' = outgoing.to;
    const targetIds = new Set(
      state.players
        .filter((player: StoredPlayer) => seat === 'all' || player.seat === seat)
        .map((player: StoredPlayer) => player.playerId),
    );
    return this.liveSockets([]).filter((socket: WebSocket) => {
      const playerId = attachedPlayerId(socket);
      return playerId !== null && targetIds.has(playerId);
    });
  }

  private liveSockets(excluded: readonly WebSocket[]): WebSocket[] {
    return this.ctx
      .getWebSockets()
      .filter((socket: WebSocket) => socket.readyState === OPEN_READY_STATE && !excluded.includes(socket));
  }

  private async load(): Promise<RoomState> {
    if (this.cached === null) {
      this.cached = (await this.ctx.storage.get<RoomState>(STATE_KEY)) ?? UNINITIALIZED_ROOM;
    }
    return this.cached;
  }

  private async save(state: RoomState): Promise<void> {
    this.cached = state;
    await this.ctx.storage.put(STATE_KEY, state);
  }
}
