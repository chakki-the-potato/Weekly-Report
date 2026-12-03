import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, ROOMS_PATH, isRoomCode } from '../src/versus/protocol';
import { ROOM_INIT_PATH } from './versus-room';

export interface VersusEnv {
  readonly VERSUS_ROOM: DurableObjectNamespace;
}

type VersusErrorCode = 'not_found' | 'method_not_allowed' | 'upgrade_required' | 'room_codes_exhausted' | 'room_init_failed';

const MAX_CREATE_ATTEMPTS = 3;
const INTERNAL_ORIGIN = 'https://versus-room.internal';
const UPGRADE_HEADER = 'Upgrade';
const WEBSOCKET_UPGRADE = 'websocket';
const STATUS_CREATED = 201;
const STATUS_NOT_FOUND = 404;
const STATUS_METHOD_NOT_ALLOWED = 405;
const STATUS_CONFLICT = 409;
const STATUS_UPGRADE_REQUIRED = 426;
const STATUS_BAD_GATEWAY = 502;
const STATUS_SERVICE_UNAVAILABLE = 503;
const SOCKET_PATH_PATTERN = new RegExp(`^${ROOMS_PATH}/([^/]+)/socket$`);

function json(status: number, body: Readonly<Record<string, unknown>>, extraHeaders: Readonly<Record<string, string>> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extraHeaders },
  });
}

function apiError(status: number, error: VersusErrorCode, extraHeaders: Readonly<Record<string, string>> = {}): Response {
  return json(status, { error }, extraHeaders);
}

function generateRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return [...bytes].map((byte: number) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
}

function roomStub(env: VersusEnv, code: string): DurableObjectStub {
  return env.VERSUS_ROOM.get(env.VERSUS_ROOM.idFromName(code));
}

async function createRoom(env: VersusEnv): Promise<Response> {
  for (let attempt = 1; attempt <= MAX_CREATE_ATTEMPTS; attempt += 1) {
    const code = generateRoomCode();
    const response = await roomStub(env, code).fetch(`${INTERNAL_ORIGIN}${ROOM_INIT_PATH}`, { method: 'POST' });
    if (response.status === STATUS_CREATED) {
      return json(STATUS_CREATED, { code });
    }
    if (response.status !== STATUS_CONFLICT) {
      console.error('versus.room_init_failed', { status: response.status, body: await response.text(), attempt });
      return apiError(STATUS_BAD_GATEWAY, 'room_init_failed');
    }
    console.warn('versus.room_code_collision', { attempt, maxAttempts: MAX_CREATE_ATTEMPTS });
  }
  return apiError(STATUS_SERVICE_UNAVAILABLE, 'room_codes_exhausted');
}

async function connectSocket(request: Request, env: VersusEnv, code: string): Promise<Response> {
  if (!isRoomCode(code)) {
    return apiError(STATUS_NOT_FOUND, 'not_found');
  }
  if (request.method !== 'GET') {
    return apiError(STATUS_METHOD_NOT_ALLOWED, 'method_not_allowed', { allow: 'GET' });
  }
  if (request.headers.get(UPGRADE_HEADER)?.toLowerCase() !== WEBSOCKET_UPGRADE) {
    return apiError(STATUS_UPGRADE_REQUIRED, 'upgrade_required', { upgrade: WEBSOCKET_UPGRADE });
  }
  return roomStub(env, code).fetch(request);
}

export function isVersusPath(pathname: string): boolean {
  return pathname.startsWith(ROOMS_PATH);
}

export async function handleVersus(request: Request, env: VersusEnv): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  if (pathname === ROOMS_PATH) {
    if (request.method !== 'POST') {
      return apiError(STATUS_METHOD_NOT_ALLOWED, 'method_not_allowed', { allow: 'POST' });
    }
    return createRoom(env);
  }
  const match = SOCKET_PATH_PATTERN.exec(pathname);
  if (match === null) {
    return apiError(STATUS_NOT_FOUND, 'not_found');
  }
  return connectSocket(request, env, match[1]);
}
