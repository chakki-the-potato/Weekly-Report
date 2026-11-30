const PHOTO_SIDE = 256;
const BACKGROUND_MAX_SIDE = 1600;
const JPEG_QUALITY = 0.82;
const IMAGE_TYPE_PREFIX = 'image/';

export class ImageFileError extends Error {
  constructor(fileName: string, reason: string) {
    super(`"${fileName}" 파일을 사진으로 쓸 수 없습니다. ${reason}`);
    this.name = 'ImageFileError';
  }
}

async function decode(file: File): Promise<ImageBitmap> {
  if (!file.type.startsWith(IMAGE_TYPE_PREFIX)) {
    throw new ImageFileError(file.name, 'JPG나 PNG 같은 그림 파일을 골라 주세요.');
  }
  try {
    return await createImageBitmap(file);
  } catch (error) {
    if (error instanceof DOMException) {
      throw new ImageFileError(file.name, '파일이 손상됐거나 브라우저가 지원하지 않는 형식입니다.');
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

export async function toPhotoDataUrl(file: File): Promise<string> {
  const bitmap = await decode(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const dataUrl = drawToDataUrl(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    PHOTO_SIDE,
    PHOTO_SIDE,
  );
  bitmap.close();
  return dataUrl;
}

export async function toBackgroundDataUrl(file: File): Promise<string> {
  const bitmap = await decode(file);
  const scale = Math.min(1, BACKGROUND_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const dataUrl = drawToDataUrl(
    bitmap,
    0,
    0,
    bitmap.width,
    bitmap.height,
    Math.round(bitmap.width * scale),
    Math.round(bitmap.height * scale),
  );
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
