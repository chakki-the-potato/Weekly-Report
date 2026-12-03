import type { PhotoEntry } from './photo-entry';
import type { PhotoSet } from './photo-set-store';

export function planInitialSets(
  existing: readonly PhotoSet[],
  legacyPhotos: readonly PhotoEntry[],
  defaultName: string,
  newId: () => string,
): PhotoSet[] | null {
  if (existing.length > 0) {
    return null;
  }
  return [{ id: newId(), name: defaultName, photos: legacyPhotos }];
}
