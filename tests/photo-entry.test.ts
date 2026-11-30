import { describe, expect, it } from 'vitest';
import { parsePhotoEntry } from '../src/settings/photo-entry';

describe('parsePhotoEntry', () => {
  it('keeps photos saved before cropping was stored, using the saved image as the source', () => {
    expect(parsePhotoEntry('data:image/jpeg;base64,AAA')).toEqual({
      image: 'data:image/jpeg;base64,AAA',
      source: 'data:image/jpeg;base64,AAA',
      crop: null,
    });
  });

  it('reads a photo with its source and crop position', () => {
    const entry = { image: 'img', source: 'src', crop: { x: 10, y: 20, side: 300 } };
    expect(parsePhotoEntry(entry)).toEqual(entry);
  });

  it('rejects broken entries', () => {
    expect(parsePhotoEntry({ image: 'img', source: 'src', crop: { x: 1, y: 2, side: 0 } })).toBeNull();
    expect(parsePhotoEntry({ image: 'img' })).toBeNull();
    expect(parsePhotoEntry(42)).toBeNull();
  });
});
