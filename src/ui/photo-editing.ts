import { decodeDataUrl, decodeImage, toPhotoSourceDataUrl } from '../settings/image-files';
import type { PhotoEntry } from '../settings/photo-entry';
import type { PhotoCropper } from './photo-cropper';

async function cropSource(cropper: PhotoCropper, source: string, previous: PhotoEntry['crop']): Promise<PhotoEntry | null> {
  const bitmap = await decodeDataUrl(source);
  try {
    const result = await cropper.crop(bitmap, previous);
    return result === null ? null : { image: result.image, source, crop: result.crop };
  } finally {
    bitmap.close();
  }
}

export async function createPhotoFromFile(cropper: PhotoCropper, file: File): Promise<PhotoEntry | null> {
  const original = await decodeImage(file);
  const source = toPhotoSourceDataUrl(original);
  original.close();
  return cropSource(cropper, source, null);
}

export function editPhoto(cropper: PhotoCropper, photo: PhotoEntry): Promise<PhotoEntry | null> {
  return cropSource(cropper, photo.source, photo.crop);
}
