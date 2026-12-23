import { describe, expect, it } from 'vitest';
import { canonicalRedirect } from '../worker/canonical-redirect';

const PLAIN_HTTP = { 'cf-visitor': '{"scheme":"http"}' };
const SECURE = { 'cf-visitor': '{"scheme":"https"}' };

function targetOf(url: string, headers: Readonly<Record<string, string>>): string | null {
  const response = canonicalRedirect(new Request(url, { headers }));
  if (response === null) {
    return null;
  }
  expect(response.status).toBe(301);
  return response.headers.get('location');
}

describe('canonical redirect', () => {
  it('sends the www address and plain http to the main address with the link kept', () => {
    expect(targetOf('https://www.weekmemo.com/?s=1200&l=ko', SECURE)).toBe('https://weekmemo.com/?s=1200&l=ko');
    expect(targetOf('http://weekmemo.com/en/', PLAIN_HTTP)).toBe('https://weekmemo.com/en/');
    expect(targetOf('http://www.weekmemo.com/', PLAIN_HTTP)).toBe('https://weekmemo.com/');
  });

  it('never sends a visitor to another site', () => {
    expect(targetOf('https://www.weekmemo.com//evil.example/login', SECURE)).toBe('https://weekmemo.com//evil.example/login');
    expect(targetOf('http://weekmemo.com/%5C%5Cevil.example', PLAIN_HTTP)).toBe('https://weekmemo.com/%5C%5Cevil.example');
  });

  it('leaves the main address and local servers alone', () => {
    expect(targetOf('https://weekmemo.com/?room=ABC234', SECURE)).toBeNull();
    expect(targetOf('http://localhost:8787/', {})).toBeNull();
    expect(targetOf('http://weekmemo.com/', {})).toBeNull();
  });
});
