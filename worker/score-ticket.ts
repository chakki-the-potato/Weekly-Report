export interface GameTicket {
  readonly id: string;
  readonly startedAt: number;
}

const HMAC_ALGORITHM: HmacImportParams = { name: 'HMAC', hash: 'SHA-256' };
const TICKET_SEPARATOR = '.';
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const BASE64_BLOCK = 4;
const encoder: TextEncoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!BASE64URL_PATTERN.test(text)) {
    return null;
  }
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((BASE64_BLOCK - (base64.length % BASE64_BLOCK)) % BASE64_BLOCK);
  let binary: string;
  try {
    binary = atob(padded);
  } catch (error) {
    if (error instanceof DOMException) {
      return null;
    }
    throw error;
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', encoder.encode(secret), HMAC_ALGORITHM, false, ['sign', 'verify']);
}

function parsePayload(bytes: Uint8Array<ArrayBuffer>): GameTicket | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return null;
    }
    throw error;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }
  const record = parsed as Record<string, unknown>;
  if (typeof record.id !== 'string' || typeof record.startedAt !== 'number' || !Number.isFinite(record.startedAt)) {
    return null;
  }
  return { id: record.id, startedAt: record.startedAt };
}

export async function issueTicket(secret: string, now: number): Promise<string> {
  const ticket: GameTicket = { id: crypto.randomUUID(), startedAt: now };
  const payload = toBase64Url(encoder.encode(JSON.stringify(ticket)));
  const signature = await crypto.subtle.sign(HMAC_ALGORITHM.name, await importKey(secret), encoder.encode(payload));
  return `${payload}${TICKET_SEPARATOR}${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyTicket(secret: string, ticket: string): Promise<GameTicket | null> {
  const parts = ticket.split(TICKET_SEPARATOR);
  if (parts.length !== 2) {
    return null;
  }
  const [payload, signatureText] = parts;
  const payloadBytes = fromBase64Url(payload);
  const signature = fromBase64Url(signatureText);
  if (payloadBytes === null || signature === null) {
    return null;
  }
  const valid = await crypto.subtle.verify(HMAC_ALGORITHM.name, await importKey(secret), signature, encoder.encode(payload));
  return valid ? parsePayload(payloadBytes) : null;
}
