const BASE_RADIUS = 14;
const RADIUS_PER_LEVEL = 8.5;
const MAX_RADIUS = 130;
const PLAIN_VALUE_LIMIT = 10000;
const UNIT_STEP = 1000;
const UNITS: readonly string[] = ['K', 'M', 'B', 'T'];
const QUEUE_WEIGHTS: readonly number[] = [5, 4, 3, 2, 1];

export const QUEUE_MAX_LEVEL = QUEUE_WEIGHTS.length;

export function valueOf(level: number): number {
  return 2 ** level;
}

export function radiusOf(level: number): number {
  return Math.min(BASE_RADIUS + RADIUS_PER_LEVEL * level, MAX_RADIUS);
}

export function formatValue(value: number): string {
  if (value < PLAIN_VALUE_LIMIT) {
    return String(value);
  }
  let scaled = value;
  let unitIndex = -1;
  while (scaled >= UNIT_STEP && unitIndex < UNITS.length - 1) {
    scaled /= UNIT_STEP;
    unitIndex += 1;
  }
  const rounded = scaled >= 100 ? Math.round(scaled) : Number(scaled.toFixed(1));
  return `${rounded}${UNITS[unitIndex]}`;
}

export function pickQueueLevel(random: () => number): number {
  const total = QUEUE_WEIGHTS.reduce((sum: number, weight: number) => sum + weight, 0);
  let remaining = random() * total;
  for (let index = 0; index < QUEUE_WEIGHTS.length; index += 1) {
    remaining -= QUEUE_WEIGHTS[index];
    if (remaining < 0) {
      return index + 1;
    }
  }
  return QUEUE_MAX_LEVEL;
}
