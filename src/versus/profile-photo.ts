import { cropPhotoToDataUrl, decodeDataUrl, decodeImage, toPhotoSourceDataUrl } from '../settings/image-files';
import type { PhotoEntry } from '../settings/photo-entry';
import { MAX_PHOTO_DATA_URL_LENGTH } from './protocol';

const PROFILE_PHOTO_SIDE = 64;
const PROFILE_PHOTO_QUALITY = 0.7;
const PROFILE_PHOTO_TYPE = 'image/jpeg';

export class ProfilePhotoError extends Error {
  constructor(readonly length: number) {
    super(
      `A shrunk profile photo is ${length} characters, over the ${MAX_PHOTO_DATA_URL_LENGTH} limit. Pick a simpler photo.`,
    );
    this.name = 'ProfilePhotoError';
  }
}

export async function shrinkProfilePhoto(dataUrl: string): Promise<string> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = PROFILE_PHOTO_SIDE;
  canvas.height = PROFILE_PHOTO_SIDE;
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('사진을 줄일 캔버스를 만들 수 없습니다. 브라우저가 canvas를 지원하는지 확인하세요.');
  }
  context.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    PROFILE_PHOTO_SIDE,
    PROFILE_PHOTO_SIDE,
  );
  const shrunk = canvas.toDataURL(PROFILE_PHOTO_TYPE, PROFILE_PHOTO_QUALITY);
  if (shrunk.length > MAX_PHOTO_DATA_URL_LENGTH) {
    throw new ProfilePhotoError(shrunk.length);
  }
  return shrunk;
}

export async function photoFromFile(file: File): Promise<PhotoEntry> {
  const original = await decodeImage(file);
  const source = toPhotoSourceDataUrl(original);
  original.close();
  const bitmap = await decodeDataUrl(source);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const x = (bitmap.width - side) / 2;
    const y = (bitmap.height - side) / 2;
    return { image: cropPhotoToDataUrl(bitmap, x, y, side), source, crop: { x, y, side } };
  } finally {
    bitmap.close();
  }
}
