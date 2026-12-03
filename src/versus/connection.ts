import { ROOMS_PATH, isRoomCode, roomSocketPath, type ClientMessage, type RoomError, type ServerMessage } from './protocol';

export type ConnectionState = 'online' | 'offline' | 'ended';

export interface ConnectionHandlers {
  message(message: ServerMessage): void;
  state(state: ConnectionState): void;
}

const RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000];
const STEADY_RETRY_MS = 5000;
const FINAL_ERRORS: ReadonlySet<RoomError> = new Set<RoomError>(['not-found', 'full', 'closed']);
const REPLACED_REASON = 'replaced';
const SERVER_MESSAGE_TYPES: ReadonlySet<string> = new Set<string>([
  'welcome',
  'room',
  'start',
  'paused',
  'resume',
  'board',
  'attack',
  'over',
  'error',
]);

function parseServerMessage(raw: string): ServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const type: unknown = (parsed as Record<string, unknown>).type;
  return typeof type === 'string' && SERVER_MESSAGE_TYPES.has(type) ? (parsed as ServerMessage) : null;
}

function socketUrl(code: string): string {
  const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${window.location.host}${roomSocketPath(code)}`;
}

export class VersusConnection {
  private socket: WebSocket | null = null;
  private attempt = 0;
  private stopped = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    readonly code: string,
    private readonly playerId: string,
    private readonly name: () => string,
    private readonly handlers: ConnectionHandlers,
  ) {
    this.open();
  }

  get isOnline(): boolean {
    return this.socket !== null && this.socket.readyState === WebSocket.OPEN;
  }

  send(message: ClientMessage): boolean {
    if (this.socket === null || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.socket.send(JSON.stringify(message));
    return true;
  }

  leave(): void {
    this.send({ type: 'leave' });
    this.close();
  }

  stopReconnecting(): void {
    this.stopped = true;
  }

  close(): void {
    this.stopped = true;
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    const socket = this.socket;
    this.socket = null;
    if (socket !== null) {
      socket.close();
    }
  }

  private open(): void {
    const socket = new WebSocket(socketUrl(this.code));
    this.socket = socket;
    socket.addEventListener('open', () => {
      if (this.socket !== socket) {
        return;
      }
      this.attempt = 0;
      this.send({ type: 'hello', playerId: this.playerId, name: this.name() });
      this.handlers.state('online');
    });
    socket.addEventListener('message', (event: MessageEvent) => {
      if (this.socket !== socket) {
        return;
      }
      this.receive(event.data);
    });
    socket.addEventListener('close', (event: CloseEvent) => {
      if (this.socket !== socket) {
        return;
      }
      this.socket = null;
      if (event.reason === REPLACED_REASON) {
        this.stopped = true;
      }
      this.handleClose(event);
    });
  }

  private receive(data: unknown): void {
    const message = typeof data === 'string' ? parseServerMessage(data) : null;
    if (message === null) {
      console.warn('versus.unreadable_message', { code: this.code, data: String(data) });
      return;
    }
    if (message.type === 'error' && FINAL_ERRORS.has(message.error)) {
      this.stopped = true;
    }
    if ((message.type === 'room' || message.type === 'welcome') && message.room.phase === 'closed') {
      this.stopped = true;
    }
    this.handlers.message(message);
  }

  private handleClose(event: CloseEvent): void {
    if (this.stopped) {
      this.handlers.state('ended');
      return;
    }
    const delay = RETRY_DELAYS_MS[this.attempt] ?? STEADY_RETRY_MS;
    console.warn('versus.socket_closed', {
      code: this.code,
      closeCode: event.code,
      reason: event.reason,
      attempt: this.attempt,
      retryInMs: delay,
    });
    this.attempt += 1;
    this.handlers.state('offline');
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.stopped) {
        this.open();
      }
    }, delay);
  }
}

export class RoomCreateError extends Error {
  constructor(readonly status: number | null, detail: string) {
    super(`Could not create a versus room (status ${status ?? 'network'}): ${detail}. Try again in a moment.`);
    this.name = 'RoomCreateError';
  }
}

export async function createRoom(): Promise<string> {
  let response: Response;
  try {
    response = await fetch(ROOMS_PATH, { method: 'POST' });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new RoomCreateError(null, error.message);
    }
    throw error;
  }
  const body = await response.text();
  if (!response.ok) {
    console.error('versus.create_failed', { path: ROOMS_PATH, status: response.status, body });
    throw new RoomCreateError(response.status, body);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new RoomCreateError(response.status, `unreadable body ${body}`);
    }
    throw error;
  }
  const code: unknown = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).code : null;
  if (typeof code !== 'string' || !isRoomCode(code)) {
    throw new RoomCreateError(response.status, `no room code in ${body}`);
  }
  return code;
}
