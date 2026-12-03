import { describe, expect, it } from 'vitest';
import { issueTicket, verifyTicket } from '../worker/score-ticket';

const SECRET = 'test-signing-secret';
const STARTED_AT = 1_800_000_000_000;

describe('score ticket', () => {
  it('verifies a ticket it issued', async () => {
    const ticket = await issueTicket(SECRET, STARTED_AT);
    const parsed = await verifyTicket(SECRET, ticket);
    expect(parsed?.startedAt).toBe(STARTED_AT);
    expect(typeof parsed?.id).toBe('string');
  });

  it('rejects a tampered payload', async () => {
    const [, signature] = (await issueTicket(SECRET, STARTED_AT)).split('.');
    const forged = btoa(JSON.stringify({ id: 'forged', startedAt: 0 }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(await verifyTicket(SECRET, `${forged}.${signature}`)).toBeNull();
  });

  it('rejects a ticket signed with another secret', async () => {
    const ticket = await issueTicket('other-secret', STARTED_AT);
    expect(await verifyTicket(SECRET, ticket)).toBeNull();
  });

  it('rejects malformed strings', async () => {
    expect(await verifyTicket(SECRET, '')).toBeNull();
    expect(await verifyTicket(SECRET, 'no-separator')).toBeNull();
    expect(await verifyTicket(SECRET, 'a.b.c')).toBeNull();
    expect(await verifyTicket(SECRET, '!!!.???')).toBeNull();
    expect(await verifyTicket(SECRET, 'a.b')).toBeNull();
  });
});
