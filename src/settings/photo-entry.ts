export interface CropRect {
  readonly x: number;
  readonly y: number;
  readonly side: number;
}

export interface PhotoEntry {
  readonly image: string;
  readonly source: string;
  readonly crop: CropRect | null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseCrop(value: unknown): CropRect | null | undefined {
  if (value === null) {
    return null;
  }
  if (typeof value !== 'object') {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  if (isFiniteNumber(record.x) && isFiniteNumber(record.y) && isFiniteNumber(record.side) && record.side > 0) {
    return { x: record.x, y: record.y, side: record.side };
  }
  return undefined;
}

export function parsePhotoEntry(value: unknown): PhotoEntry | null {
  if (typeof value === 'string') {
    return { image: value, source: value, crop: null };
  }
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const crop = parseCrop(record.crop);
  if (typeof record.image !== 'string' || typeof record.source !== 'string' || crop === undefined) {
    return null;
  }
  return { image: record.image, source: record.source, crop };
}
