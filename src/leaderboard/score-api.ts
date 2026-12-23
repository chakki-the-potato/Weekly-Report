import { weekStart, type ScorePeriod } from './score-period';

export const MAX_NICKNAME_LENGTH = 12;
export const MAX_SCORE = 10000000;

const ENDPOINT = 'https://zsyfkqltancxnqdtmvpq.supabase.co/rest/v1/scores';
const PUBLISHABLE_KEY = 'sb_publishable_9Ams76jXWN_f2M80Usgs4Q_0il3dBgl';
const TOP_LIMIT = 50;
const MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 400;
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;
const CONTENT_RANGE_COUNT = /\/(\d+)$/;
const TICKET_ENDPOINT = '/api/game';
const SUBMIT_ENDPOINT = '/api/scores';
const NICKNAME_REJECTED_STATUS = 422;
const NICKNAME_REJECTED_CODE = 'nickname_rejected';

export type ScoreOperation = 'ticket' | 'submit' | 'top' | 'position';

export interface ScoreRow {
  readonly id: number;
  readonly nickname: string;
  readonly score: number;
}

export class ScoreApiError extends Error {
  readonly operation: ScoreOperation;
  readonly status: number | null;
  readonly body: string;

  constructor(operation: ScoreOperation, status: number | null, body: string, message: string) {
    super(`Leaderboard ${operation} failed: ${message}`);
    this.name = 'ScoreApiError';
    this.operation = operation;
    this.status = status;
    this.body = body;
  }
}

export function normalizeNickname(input: string): string {
  return Array.from(input.trim()).slice(0, MAX_NICKNAME_LENGTH).join('');
}

export function parseContentRangeCount(header: string | null): number {
  const match = header === null ? null : CONTENT_RANGE_COUNT.exec(header.trim());
  if (match === null) {
    throw new ScoreApiError('position', null, header ?? '', 'content-range header has no total count');
  }
  return Number(match[1]);
}

function headers(extra: Readonly<Record<string, string>> = {}): Record<string, string> {
  return { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json', ...extra };
}

async function send(operation: ScoreOperation, url: string, init: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ScoreApiError(operation, null, '', `network error (${error.message}). Check the connection.`);
    }
    throw error;
  }
  if (!response.ok) {
    throw new ScoreApiError(operation, response.status, await response.text(), `HTTP ${response.status}`);
  }
  return response;
}

function isRetryable(error: ScoreApiError): boolean {
  return error.status === null || error.status === TOO_MANY_REQUESTS || error.status >= SERVER_ERROR;
}

function wait(delayMs: number): Promise<void> {
  return new Promise<void>((resolve: () => void) => {
    setTimeout(resolve, delayMs);
  });
}

async function sendWithRetry(operation: ScoreOperation, url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await send(operation, url, init);
    } catch (error) {
      if (!(error instanceof ScoreApiError) || attempt >= MAX_ATTEMPTS || !isRetryable(error)) {
        throw error;
      }
      const delayMs = BASE_DELAY_MS * 2 ** (attempt - 1);
      console.warn('leaderboard.retry', { operation, attempt, delayMs, status: error.status, body: error.body });
      await wait(delayMs);
    }
  }
}

function parseRow(value: unknown): ScoreRow | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.id !== 'number' || typeof record.nickname !== 'string' || typeof record.score !== 'number') {
    return null;
  }
  return { id: record.id, nickname: record.nickname, score: record.score };
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return undefined;
    }
    throw error;
  }
}

async function readJson(operation: ScoreOperation, response: Response): Promise<{ body: string; parsed: unknown }> {
  const body = await response.text();
  const parsed = parseJson(body);
  if (parsed === undefined) {
    throw new ScoreApiError(operation, response.status, body, 'response is not JSON');
  }
  return { body, parsed };
}

export function isNicknameRejected(error: ScoreApiError): boolean {
  if (error.operation !== 'submit' || error.status !== NICKNAME_REJECTED_STATUS) {
    return false;
  }
  const parsed = parseJson(error.body);
  return typeof parsed === 'object' && parsed !== null && (parsed as Record<string, unknown>).error === NICKNAME_REJECTED_CODE;
}

async function readRows(operation: ScoreOperation, response: Response): Promise<readonly ScoreRow[]> {
  const { body, parsed } = await readJson(operation, response);
  if (!Array.isArray(parsed)) {
    throw new ScoreApiError(operation, response.status, body, 'response is not an array of rows');
  }
  const rows = parsed.map((item: unknown) => parseRow(item));
  if (rows.some((row: ScoreRow | null) => row === null)) {
    throw new ScoreApiError(operation, response.status, body, 'response row is missing id, nickname or score');
  }
  return rows.filter((row: ScoreRow | null): row is ScoreRow => row !== null);
}

export async function requestTicket(): Promise<string> {
  const response = await sendWithRetry('ticket', TICKET_ENDPOINT, { method: 'POST' });
  const { body, parsed } = await readJson('ticket', response);
  const ticket: unknown = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).ticket : null;
  if (typeof ticket !== 'string') {
    throw new ScoreApiError('ticket', response.status, body, 'response has no ticket string');
  }
  return ticket;
}

export async function submitScore(ticket: string, nickname: string, score: number): Promise<ScoreRow> {
  const response = await send('submit', SUBMIT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket, nickname, score }),
  });
  const { body, parsed } = await readJson('submit', response);
  const row = parseRow(parsed);
  if (row === null) {
    throw new ScoreApiError('submit', response.status, body, 'response is missing id, nickname or score');
  }
  return row;
}

function periodFilter(period: ScorePeriod): string {
  return period === 'week' ? `&created_at=gte.${weekStart(Date.now()).toISOString()}` : '';
}

export async function fetchTopScores(period: ScorePeriod): Promise<readonly ScoreRow[]> {
  const url = `${ENDPOINT}?select=id,nickname,score&order=score.desc,created_at.asc&limit=${TOP_LIMIT}${periodFilter(period)}`;
  const response = await sendWithRetry('top', url, { method: 'GET', headers: headers() });
  return readRows('top', response);
}

export async function fetchPosition(score: number, period: ScorePeriod): Promise<number> {
  const url = `${ENDPOINT}?select=id&score=gt.${score}${periodFilter(period)}`;
  const response = await sendWithRetry('position', url, {
    method: 'HEAD',
    headers: headers({ Prefer: 'count=exact' }),
  });
  return parseContentRangeCount(response.headers.get('content-range')) + 1;
}
