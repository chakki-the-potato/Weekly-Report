export interface Settings {
  readonly name: string;
  readonly background: string | null;
  readonly photos: readonly string[];
  readonly best: number;
}

export const DEFAULT_NAME = '주간보고서';
export const MAX_NAME_LENGTH = 30;
export const MAX_PHOTOS = 12;

const STORAGE_KEY = 'weekly-report.settings.v1';
const QUOTA_ERROR_NAME = 'QuotaExceededError';

export const DEFAULT_SETTINGS: Settings = {
  name: DEFAULT_NAME,
  background: null,
  photos: [],
  best: 0,
};

export class StorageFullError extends Error {
  constructor() {
    super('브라우저 저장 공간이 가득 찼습니다. 등록한 사진을 몇 장 지운 뒤 다시 시도하세요.');
    this.name = 'StorageFullError';
  }
}

function isSettings(value: unknown): value is Settings {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.name === 'string' &&
    (record.background === null || typeof record.background === 'string') &&
    Array.isArray(record.photos) &&
    record.photos.every((photo: unknown) => typeof photo === 'string') &&
    typeof record.best === 'number' &&
    Number.isFinite(record.best)
  );
}

export function normalizeName(input: string): string {
  const trimmed = input.trim().slice(0, MAX_NAME_LENGTH);
  return trimmed.length === 0 ? DEFAULT_NAME : trimmed;
}

export function loadSettings(): Settings {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return DEFAULT_SETTINGS;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.warn('저장된 설정을 읽을 수 없어 초기화합니다.', { key: STORAGE_KEY, reason: error.message });
      window.localStorage.removeItem(STORAGE_KEY);
      return DEFAULT_SETTINGS;
    }
    throw error;
  }
  if (!isSettings(parsed)) {
    console.warn('저장된 설정 형식이 달라 초기화합니다.', { key: STORAGE_KEY });
    window.localStorage.removeItem(STORAGE_KEY);
    return DEFAULT_SETTINGS;
  }
  return parsed;
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    if (error instanceof DOMException && error.name === QUOTA_ERROR_NAME) {
      throw new StorageFullError();
    }
    throw error;
  }
}
