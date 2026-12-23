import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleApi, type ScoreApiEnv } from '../worker/score-submit';
import { issueTicket } from '../worker/score-ticket';

const SECRET = 'test-signing-secret';
const SUPABASE_KEY = 'test-supabase-key';
const NOW = 1_800_000_000_000;
const ONE_MINUTE_MS = 60_000;
const ONE_DAY_MS = 24 * 60 * ONE_MINUTE_MS;
const SCORES_URL = 'https://weekmemo.com/api/scores';

function fakeEnv(allowed: boolean = true): ScoreApiEnv {
  return {
    SCORE_SIGNING_SECRET: SECRET,
    SUPABASE_SECRET_KEY: SUPABASE_KEY,
    SCORE_LIMITER: { limit: async (): Promise<{ success: boolean }> => ({ success: allowed }) },
  };
}

function scoreRequest(body: Readonly<Record<string, unknown>>): Request {
  return new Request(SCORES_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.1' },
    body: JSON.stringify(body),
  });
}

function supabaseReturning(status: number, body: string): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async (): Promise<Response> => new Response(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function errorOf(response: Response): Promise<unknown> {
  return ((await response.json()) as Record<string, unknown>).error;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('handleApi', () => {
  it('issues a ticket on POST /api/game', async () => {
    const response = await handleApi(new Request('https://weekmemo.com/api/game', { method: 'POST' }), fakeEnv(), NOW);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(typeof ((await response.json()) as Record<string, unknown>).ticket).toBe('string');
  });

  it('stores a plausible score with the ticket id and the secret key only', async () => {
    const ticket = await issueTicket(SECRET, NOW - ONE_MINUTE_MS);
    const fetchMock = supabaseReturning(201, JSON.stringify([{ id: 7, nickname: '김대리', score: 1000, game_id: 'x' }]));
    const response = await handleApi(scoreRequest({ ticket, nickname: '  김대리 ', score: 1000 }), fakeEnv(), NOW);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: 7, nickname: '김대리', score: 1000 });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('apikey')).toBe(SUPABASE_KEY);
    expect(headers.has('authorization')).toBe(false);
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body.nickname).toBe('김대리');
    expect(body.score).toBe(1000);
    expect(typeof body.game_id).toBe('string');
  });

  it('rejects a score posted too soon after the game started', async () => {
    const ticket = await issueTicket(SECRET, NOW - 5000);
    const fetchMock = supabaseReturning(201, '[]');
    const response = await handleApi(scoreRequest({ ticket, nickname: 'kim', score: 100 }), fakeEnv(), NOW);
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toBe('implausible_score');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a reused ticket when Supabase answers 409', async () => {
    const ticket = await issueTicket(SECRET, NOW - ONE_MINUTE_MS);
    supabaseReturning(409, '{"code":"23505"}');
    const response = await handleApi(scoreRequest({ ticket, nickname: 'kim', score: 1000 }), fakeEnv(), NOW);
    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('ticket_used');
  });

  it('accepts a run that was saved and finished weeks later, but not one from long ago', async () => {
    supabaseReturning(201, JSON.stringify([{ id: 8, nickname: 'kim', score: 1000, game_id: 'x' }]));
    const resumed = await issueTicket(SECRET, NOW - 20 * ONE_DAY_MS);
    const accepted = await handleApi(scoreRequest({ ticket: resumed, nickname: 'kim', score: 1000 }), fakeEnv(), NOW);
    expect(accepted.status).toBe(201);
    const ancient = await issueTicket(SECRET, NOW - 31 * ONE_DAY_MS);
    const refused = await handleApi(scoreRequest({ ticket: ancient, nickname: 'kim', score: 1000 }), fakeEnv(), NOW);
    expect(refused.status).toBe(400);
    expect(await errorOf(refused)).toBe('invalid_ticket');
  });

  it('rejects a forged ticket', async () => {
    const ticket = await issueTicket('other-secret', NOW - ONE_MINUTE_MS);
    const response = await handleApi(scoreRequest({ ticket, nickname: 'kim', score: 1000 }), fakeEnv(), NOW);
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('invalid_ticket');
  });

  it('refuses when the rate limiter says no', async () => {
    const ticket = await issueTicket(SECRET, NOW - ONE_MINUTE_MS);
    const response = await handleApi(scoreRequest({ ticket, nickname: 'kim', score: 1000 }), fakeEnv(false), NOW);
    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe('rate_limited');
  });

  it('rejects a banned nickname', async () => {
    const ticket = await issueTicket(SECRET, NOW - ONE_MINUTE_MS);
    const response = await handleApi(scoreRequest({ ticket, nickname: 'Fu ck', score: 1000 }), fakeEnv(), NOW);
    expect(response.status).toBe(422);
    expect(await errorOf(response)).toBe('nickname_rejected');
  });
});
