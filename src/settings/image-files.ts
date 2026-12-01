const PHOTO_SIDE = 256;
const BACKGROUND_MAX_SIDE = 1600;
const PHOTO_SOURCE_MAX_SIDE = 1024;
const JPEG_QUALITY = 0.82;
const IMAGE_TYPE_PREFIX = 'image/';

export type ImageFileProblem = 'notImage' | 'unreadable';

export class ImageFileError extends Error {
  constructor(
    readonly fileName: string,
    readonly problem: ImageFileProblem,
  ) {
    super(`Cannot use "${fileName}" as a photo (${problem}).`);
    this.name = 'ImageFileError';
  }
}

export async function decodeImage(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith(IMAGE_TYPE_PREFIX)) {
    throw new ImageFileError(file.name, 'notImage');
  }
  try {
    return await createImageBitmap(file);
  } catch (error) {
    if (error instanceof DOMException) {
      throw new ImageFileError(file.name, 'unreadable');
    }
    throw error;
  }
}

function drawToDataUrl(
  bitmap: ImageBitmap,
  sourceX: number,
  sourceY: number,
  sourceWidth: number,
  sourceHeight: number,
  width: number,
  height: number,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('사진을 줄일 캔버스를 만들 수 없습니다. 브라우저가 canvas를 지원하는지 확인하세요.');
  }
  context.drawImage(bitmap, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

export function cropPhotoToDataUrl(bitmap: ImageBitmap, sourceX: number, sourceY: number, side: number): string {
  return drawToDataUrl(bitmap, sourceX, sourceY, side, side, PHOTO_SIDE, PHOTO_SIDE);
}

function shrinkToDataUrl(bitmap: ImageBitmap, maxSide: number): string {
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  return drawToDataUrl(
    bitmap,
    0,
    0,
    bitmap.width,
    bitmap.height,
    Math.round(bitmap.width * scale),
    Math.round(bitmap.height * scale),
  );
}

export function toPhotoSourceDataUrl(bitmap: ImageBitmap): string {
  return shrinkToDataUrl(bitmap, PHOTO_SOURCE_MAX_SIDE);
}

export async function decodeDataUrl(dataUrl: string): Promise<ImageBitmap> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  return createImageBitmap(image);
}

export async function toBackgroundDataUrl(file: File): Promise<string> {
  const bitmap = await decodeImage(file);
  const dataUrl = shrinkToDataUrl(bitmap, BACKGROUND_MAX_SIDE);
  bitmap.close();
  return dataUrl;
}

export async function loadImages(dataUrls: readonly string[]): Promise<HTMLImageElement[]> {
  return Promise.all(
    dataUrls.map(async (dataUrl: string): Promise<HTMLImageElement> => {
      const image = new Image();
      image.src = dataUrl;
      await image.decode();
      return image;
    }),
  );
}
