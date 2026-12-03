import { parsePhotoEntry, type PhotoEntry } from './photo-entry';

export interface Settings {
  readonly name: string;
  readonly background: string | null;
  readonly activeSetId: string | null;
  readonly best: number;
  readonly nickname: string;
}

export const DEFAULT_NAME = '';
export const MAX_NAME_LENGTH = 30;
export const MAX_PHOTOS = 12;

const STORAGE_KEY = 'weekly-report.settings.v1';
const QUOTA_ERROR_NAME = 'QuotaExceededError';
const LEGACY_DEFAULT_NAME = '주간보고서';

export const DEFAULT_SETTINGS: Settings = {
  name: DEFAULT_NAME,
  background: null,
  activeSetId: null,
  best: 0,
  nickname: '',
};

export class StorageFullError extends Error {
  constructor() {
    super('Browser storage is full. Remove some photos and try again.');
    this.name = 'StorageFullError';
  }
}

function parseSettings(value: unknown): Settings | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.name !== 'string' ||
    (record.background !== null && typeof record.background !== 'string') ||
    typeof record.best !== 'number' ||
    !Number.isFinite(record.best)
  ) {
    return null;
  }
  return {
    name: record.name === LEGACY_DEFAULT_NAME ? DEFAULT_NAME : record.name,
    background: record.background,
    activeSetId: typeof record.activeSetId === 'string' ? record.activeSetId : null,
    best: record.best,
    nickname: typeof record.nickname === 'string' ? record.nickname : '',
  };
}

export function normalizeName(input: string): string {
  return input.trim().slice(0, MAX_NAME_LENGTH);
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
  const settings = parseSettings(parsed);
  if (settings === null) {
    console.warn('저장된 설정 형식이 달라 초기화합니다.', { key: STORAGE_KEY });
    window.localStorage.removeItem(STORAGE_KEY);
    return DEFAULT_SETTINGS;
  }
  return settings;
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

export function takeLegacyPhotos(): PhotoEntry[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return [];
    }
    throw error;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return [];
  }
  const photos = (parsed as Record<string, unknown>).photos;
  if (!Array.isArray(photos)) {
    return [];
  }
  return photos
    .map((photo: unknown) => parsePhotoEntry(photo))
    .filter((photo: PhotoEntry | null): photo is PhotoEntry => photo !== null)
    .slice(0, MAX_PHOTOS);
}
