import { describe, expect, it } from 'vitest';
import type { PhotoEntry } from '../src/settings/photo-entry';
import { planInitialSets } from '../src/settings/photo-set-migration';
import type { PhotoSet } from '../src/settings/photo-set-store';

const PHOTO: PhotoEntry = { image: 'img', source: 'src', crop: null };

describe('planInitialSets', () => {
  it('moves legacy photos into one default set when no sets exist', () => {
    expect(planInitialSets([], [PHOTO], '내 사진', () => 'new-id')).toEqual([
      { id: 'new-id', name: '내 사진', photos: [PHOTO] },
    ]);
  });

  it('creates an empty default set when there are no legacy photos', () => {
    expect(planInitialSets([], [], '내 사진', () => 'new-id')).toEqual([
      { id: 'new-id', name: '내 사진', photos: [] },
    ]);
  });

  it('returns null when sets already exist', () => {
    const existing: PhotoSet[] = [{ id: 'a', name: 'A', photos: [] }];
    expect(planInitialSets(existing, [PHOTO], '내 사진', () => 'new-id')).toBeNull();
  });
});
