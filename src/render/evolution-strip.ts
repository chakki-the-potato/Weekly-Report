import { formatValue, valueOf } from '../game/levels';
import type { ImageLookup } from './renderer';
import { paintPiece } from './piece-painter';

const STRIP_LEVELS = 11;
const STRIP_HEIGHT = 44;
const MIN_RADIUS = 9;
const MAX_RADIUS = 16;
const SIDE_PADDING = 6;

export function stripLabel(): string {
  const values = Array.from({ length: STRIP_LEVELS }, (_: unknown, index: number) =>
    formatValue(valueOf(index + 1)),
  );
  return `합쳐지는 순서: ${values.join(', ')}`;
}

export function paintEvolutionStrip(canvas: HTMLCanvasElement, imageOf: ImageLookup): void {
  const width = canvas.clientWidth;
  const ratio = window.devicePixelRatio;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(STRIP_HEIGHT * ratio);
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('진화 순서 캔버스를 만들 수 없습니다. 브라우저가 canvas를 지원하는지 확인하세요.');
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, STRIP_HEIGHT);
  const step = (width - SIDE_PADDING * 2) / STRIP_LEVELS;
  const radiusLimit = Math.min(MAX_RADIUS, step / 2 - 1);
  for (let index = 0; index < STRIP_LEVELS; index += 1) {
    const level = index + 1;
    const radius = MIN_RADIUS + ((radiusLimit - MIN_RADIUS) * index) / (STRIP_LEVELS - 1);
    const x = SIDE_PADDING + step * (index + 0.5);
    const y = STRIP_HEIGHT / 2 + 2;
    paintPiece(
      context,
      { level, x, y, radius, topY: y - radius, image: imageOf(level), selected: false, showBadge: false },
      () => {
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
      },
    );
  }
}
