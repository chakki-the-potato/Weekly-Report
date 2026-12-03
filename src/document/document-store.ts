import { StorageFullError } from '../settings/settings-store';

export type DocumentKind = 'docx' | 'pdf';

export interface StoredDocument {
  readonly fileName: string;
  readonly kind: DocumentKind;
  readonly html: string;
}

const STORAGE_KEY = 'weekly-report.document.v1';
const QUOTA_ERROR_NAME = 'QuotaExceededError';
const KINDS: readonly DocumentKind[] = ['docx', 'pdf'];

function isKind(value: unknown): value is DocumentKind {
  return KINDS.some((kind: DocumentKind) => kind === value);
}

export function parseStoredDocument(value: unknown): StoredDocument | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.fileName !== 'string' || !isKind(record.kind) || typeof record.html !== 'string') {
    return null;
  }
  return { fileName: record.fileName, kind: record.kind, html: record.html };
}

export function loadDocument(): StoredDocument | null {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.warn('저장된 내 문서를 읽을 수 없어 지웁니다.', { key: STORAGE_KEY, reason: error.message });
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    throw error;
  }
  const stored = parseStoredDocument(parsed);
  if (stored === null) {
    console.warn('저장된 내 문서 형식이 달라 지웁니다.', { key: STORAGE_KEY });
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return stored;
}

export function saveDocument(stored: StoredDocument): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch (error) {
    if (error instanceof DOMException && error.name === QUOTA_ERROR_NAME) {
      throw new StorageFullError();
    }
    throw error;
  }
}

export function clearDocument(): void {
  window.localStorage.removeItem(STORAGE_KEY);
}
