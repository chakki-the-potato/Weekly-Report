import type { PhotoEntry } from './photo-entry';
import type { PhotoSet } from './photo-set-store';

export const POOL_SET_ID = 'all';
export const MAX_POOL_PHOTOS = 60;

export function withNewPhotos(pool: readonly PhotoEntry[], photos: readonly PhotoEntry[]): PhotoEntry[] {
  const known = new Set<string>(pool.map((photo: PhotoEntry) => photo.image));
  const added: PhotoEntry[] = [];
  for (const photo of photos) {
    if (!known.has(photo.image)) {
      known.add(photo.image);
      added.push(photo);
    }
  }
  return [...pool, ...added];
}

export function poolFromSets(sets: readonly PhotoSet[]): PhotoEntry[] {
  return sets.reduce(
    (pool: PhotoEntry[], set: PhotoSet) => withNewPhotos(pool, set.photos),
    [],
  );
}

export function withoutImages(photos: readonly PhotoEntry[], images: ReadonlySet<string>): PhotoEntry[] {
  return photos.filter((photo: PhotoEntry) => !images.has(photo.image));
}

export function removedImages(before: readonly PhotoEntry[], after: readonly PhotoEntry[]): Set<string> {
  const kept = new Set<string>(after.map((photo: PhotoEntry) => photo.image));
  return new Set<string>(
    before.map((photo: PhotoEntry) => photo.image).filter((image: string) => !kept.has(image)),
  );
}

export function withPhotoReplaced(photos: readonly PhotoEntry[], image: string, next: PhotoEntry): PhotoEntry[] {
  return photos.map((photo: PhotoEntry) => (photo.image === image ? next : photo));
}
