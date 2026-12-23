import { MAX_SCORE, normalizeNickname } from '../src/leaderboard/score-api';
import { containsBannedWord } from './nickname-filter';
import { issueTicket, verifyTicket, type GameTicket } from './score-ticket';

export interface ScoreApiEnv {
  readonly SCORE_SIGNING_SECRET: string;
  readonly SUPABASE_SECRET_KEY: string;
  readonly SCORE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

type ApiErrorCode =
  | 'not_found'
  | 'method_not_allowed'
  | 'rate_limited'
  | 'invalid_request'
  | 'invalid_ticket'
  | 'nickname_rejected'
  | 'implausible_score'
  | 'ticket_used'
  | 'storage_failed';

interface ScoreSubmission {
  readonly ticket: string;
  readonly nickname: string;
  readonly score: number;
}

interface StoredScore {
  readonly id: number;
  readonly nickname: string;
  readonly score: number;
}

const SCORES_ENDPOINT = 'https://zsyfkqltancxnqdtmvpq.supabase.co/rest/v1/scores';
const GAME_PATH = '/api/game';
const SCORES_PATH = '/api/scores';
const ALLOWED_METHOD = 'POST';
const CLIENT_IP_HEADER = 'cf-connecting-ip';
const UNKNOWN_CLIENT = 'unknown';
const MILLISECONDS_PER_SECOND = 1000;
const MIN_GAME_SECONDS = 10;
const MAX_POINTS_PER_SECOND = 500;
const TICKET_MAX_AGE_MS = 30 * 24 * 60 * 60 * MILLISECONDS_PER_SECOND;
const STATUS_OK = 200;
const STATUS_CREATED = 201;
const STATUS_BAD_REQUEST = 400;
const STATUS_NOT_FOUND = 404;
const STATUS_METHOD_NOT_ALLOWED = 405;
const STATUS_CONFLICT = 409;
const STATUS_UNPROCESSABLE = 422;
const STATUS_TOO_MANY_REQUESTS = 429;
const STATUS_BAD_GATEWAY = 502;

function json(status: number, body: Readonly<Record<string, unknown>>, extraHeaders: Readonly<Record<string, string>> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extraHeaders },
  });
}

function apiError(status: number, error: ApiErrorCode): Response {
  return json(status, { error });
}

async function readSubmission(request: Request): Promise<ScoreSubmission | null> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }
  const record = parsed as Record<string, unknown>;
  if (typeof record.ticket !== 'string' || typeof record.nickname !== 'string' || typeof record.score !== 'number') {
    return null;
  }
  return { ticket: record.ticket, nickname: record.nickname, score: record.score };
}

function isPlausible(ticket: GameTicket, score: number, now: number): boolean {
  const elapsedSeconds = (now - ticket.startedAt) / MILLISECONDS_PER_SECOND;
  return elapsedSeconds >= MIN_GAME_SECONDS && score <= elapsedSeconds * MAX_POINTS_PER_SECOND;
}

function parseStoredScore(body: string): StoredScore | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
  const row: unknown = Array.isArray(parsed) ? parsed[0] : null;
  if (typeof row !== 'object' || row === null) {
    return null;
  }
  const record = row as Record<string, unknown>;
  if (typeof record.id !== 'number' || typeof record.nickname !== 'string' || typeof record.score !== 'number') {
    return null;
  }
  return { id: record.id, nickname: record.nickname, score: record.score };
}

async function insertScore(env: ScoreApiEnv, nickname: string, score: number, gameId: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(SCORES_ENDPOINT, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_SECRET_KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ nickname, score, game_id: gameId }),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      console.error('score.insert_unreachable', { status: null, body: error.message, score });
      return apiError(STATUS_BAD_GATEWAY, 'storage_failed');
    }
    throw error;
  }
  const body = await response.text();
  if (response.status === STATUS_CONFLICT) {
    return apiError(STATUS_CONFLICT, 'ticket_used');
  }
  const stored = response.ok ? parseStoredScore(body) : null;
  if (stored === null) {
    console.error('score.insert_failed', { status: response.status, body, score });
    return apiError(STATUS_BAD_GATEWAY, 'storage_failed');
  }
  return json(STATUS_CREATED, { id: stored.id, nickname: stored.nickname, score: stored.score });
}

async function handleGame(env: ScoreApiEnv, now: number): Promise<Response> {
  return json(STATUS_OK, { ticket: await issueTicket(env.SCORE_SIGNING_SECRET, now) });
}

async function handleScores(request: Request, env: ScoreApiEnv, now: number): Promise<Response> {
  const limit = await env.SCORE_LIMITER.limit({ key: request.headers.get(CLIENT_IP_HEADER) ?? UNKNOWN_CLIENT });
  if (!limit.success) {
    return apiError(STATUS_TOO_MANY_REQUESTS, 'rate_limited');
  }
  const submission = await readSubmission(request);
  if (submission === null) {
    return apiError(STATUS_BAD_REQUEST, 'invalid_request');
  }
  const ticket = await verifyTicket(env.SCORE_SIGNING_SECRET, submission.ticket);
  if (ticket === null || now - ticket.startedAt > TICKET_MAX_AGE_MS) {
    return apiError(STATUS_BAD_REQUEST, 'invalid_ticket');
  }
  const nickname = normalizeNickname(submission.nickname);
  if (nickname === '') {
    return apiError(STATUS_BAD_REQUEST, 'invalid_request');
  }
  if (containsBannedWord(nickname)) {
    return apiError(STATUS_UNPROCESSABLE, 'nickname_rejected');
  }
  const { score } = submission;
  if (!Number.isInteger(score) || score < 1 || score > MAX_SCORE) {
    return apiError(STATUS_BAD_REQUEST, 'invalid_request');
  }
  if (!isPlausible(ticket, score, now)) {
    return apiError(STATUS_UNPROCESSABLE, 'implausible_score');
  }
  return insertScore(env, nickname, score, ticket.id);
}

export async function handleApi(request: Request, env: ScoreApiEnv, now: number): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path !== GAME_PATH && path !== SCORES_PATH) {
    return apiError(STATUS_NOT_FOUND, 'not_found');
  }
  if (request.method !== ALLOWED_METHOD) {
    return json(STATUS_METHOD_NOT_ALLOWED, { error: 'method_not_allowed' }, { allow: ALLOWED_METHOD });
  }
  return path === GAME_PATH ? handleGame(env, now) : handleScores(request, env, now);
}
