import { describe, expect, it } from 'vitest';
import type { PhotoEntry } from '../src/settings/photo-entry';
import { poolFromSets, removedImages, withNewPhotos, withPhotoReplaced, withoutImages } from '../src/settings/photo-pool';

function photo(image: string): PhotoEntry {
  return { image, source: `${image}-src`, crop: null };
}

describe('photo pool', () => {
  it('builds the pool from every set without duplicates', () => {
    const pool = poolFromSets([
      { id: 'a', name: 'A', photos: [photo('1'), photo('2')] },
      { id: 'b', name: 'B', photos: [photo('2'), photo('3')] },
    ]);
    expect(pool.map((entry: PhotoEntry) => entry.image)).toEqual(['1', '2', '3']);
  });

  it('appends only photos the pool does not have yet', () => {
    expect(withNewPhotos([photo('1')], [photo('1'), photo('4')]).map((entry: PhotoEntry) => entry.image)).toEqual([
      '1',
      '4',
    ]);
  });

  it('finds the photos removed from the pool and drops them from a set', () => {
    const gone = removedImages([photo('1'), photo('2')], [photo('2')]);
    expect([...gone]).toEqual(['1']);
    expect(withoutImages([photo('1'), photo('3')], gone).map((entry: PhotoEntry) => entry.image)).toEqual(['3']);
  });

  it('replaces an edited photo where it appears', () => {
    const edited = photo('1b');
    expect(withPhotoReplaced([photo('1'), photo('2')], '1', edited)).toEqual([edited, photo('2')]);
  });
});
