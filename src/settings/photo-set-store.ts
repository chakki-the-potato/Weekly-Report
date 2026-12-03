import { parsePhotoEntry, type PhotoEntry } from './photo-entry';

export interface PhotoSet {
  readonly id: string;
  readonly name: string;
  readonly photos: readonly PhotoEntry[];
}

export interface StoredPhotoSet {
  readonly set: PhotoSet;
  readonly order: number;
}

const DATABASE_NAME = 'weekly-report';
const DATABASE_VERSION = 1;
const STORE_NAME = 'photo-sets';
const STORAGE_HINT = 'The browser storage may be blocked or full. Check the site storage settings and try again.';

export class PhotoStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhotoStorageError';
  }
}

function storageError(action: string, cause: DOMException | Error | null): Error {
  const reason = cause === null ? 'unknown reason' : `${cause.name}: ${cause.message}`;
  return new PhotoStorageError(`Could not ${action} photo sets (${reason}). ${STORAGE_HINT}`);
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve: (db: IDBDatabase) => void, reject: (error: Error) => void) => {
    if (typeof indexedDB === 'undefined') {
      reject(storageError('open', new Error('indexedDB is not available')));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.addEventListener('upgradeneeded', () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    });
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () => reject(storageError('open', request.error)));
    request.addEventListener('blocked', () => reject(storageError('open', new Error('database is blocked'))));
  });
}

async function withStore<T>(
  action: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve: (value: T) => void, reject: (error: Error) => void) => {
      const transaction = db.transaction(STORE_NAME, mode);
      const request = run(transaction.objectStore(STORE_NAME));
      let result: T;
      request.addEventListener('success', () => {
        result = request.result;
      });
      transaction.addEventListener('complete', () => resolve(result));
      transaction.addEventListener('error', () => reject(storageError(action, transaction.error)));
      transaction.addEventListener('abort', () => reject(storageError(action, transaction.error)));
    });
  } finally {
    db.close();
  }
}

function parseStored(value: unknown): StoredPhotoSet | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    typeof record.name !== 'string' ||
    typeof record.order !== 'number' ||
    !Array.isArray(record.photos)
  ) {
    return null;
  }
  const photos = record.photos.map((photo: unknown) => parsePhotoEntry(photo));
  if (photos.some((photo: PhotoEntry | null) => photo === null)) {
    return null;
  }
  return {
    set: {
      id: record.id,
      name: record.name,
      photos: photos.filter((photo: PhotoEntry | null): photo is PhotoEntry => photo !== null),
    },
    order: record.order,
  };
}

export async function loadStoredPhotoSets(): Promise<StoredPhotoSet[]> {
  const records = await withStore<unknown[]>('load', 'readonly', (store: IDBObjectStore) => store.getAll());
  return records
    .map((record: unknown) => parseStored(record))
    .filter((stored: StoredPhotoSet | null): stored is StoredPhotoSet => stored !== null)
    .sort((a: StoredPhotoSet, b: StoredPhotoSet) => a.order - b.order);
}

export async function loadPhotoSets(): Promise<PhotoSet[]> {
  const stored = await loadStoredPhotoSets();
  return stored.map((entry: StoredPhotoSet) => entry.set);
}

export async function savePhotoSet(set: PhotoSet, order: number): Promise<void> {
  await withStore<IDBValidKey>('save', 'readwrite', (store: IDBObjectStore) =>
    store.put({ id: set.id, name: set.name, photos: set.photos, order }),
  );
}

export async function deletePhotoSet(id: string): Promise<void> {
  await withStore<undefined>('delete', 'readwrite', (store: IDBObjectStore) => store.delete(id));
}

export function createSetId(): string {
  return crypto.randomUUID();
}
