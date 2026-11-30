import { radiusOf } from '../game/levels';
import { paintPiece } from './piece-painter';

const SCENE_WIDTH = 480;
const SCENE_HEIGHT = 300;

interface PreviewPiece {
  readonly level: number;
  readonly x: number;
  readonly y: number;
}

const PILE: readonly PreviewPiece[] = [
  { level: 8, x: 84, y: 218 },
  { level: 6, x: 226, y: 235 },
  { level: 9, x: 388, y: 210 },
  { level: 4, x: 165, y: 128 },
  { level: 3, x: 300, y: 150 },
  { level: 2, x: 40, y: 110 },
  { level: 1, x: 232, y: 40 },
];

export function paintStartPreview(canvas: HTMLCanvasElement): void {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  if (context === null) {
    throw new Error('미리보기 캔버스를 만들 수 없습니다. 브라우저가 canvas를 지원하는지 확인하세요.');
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const scale = Math.min(width / SCENE_WIDTH, height / SCENE_HEIGHT);
  const offsetX = (width - SCENE_WIDTH * scale) / 2;
  const offsetY = height - SCENE_HEIGHT * scale;
  context.translate(offsetX, offsetY);
  context.scale(scale, scale);
  for (const piece of PILE) {
    const radius = radiusOf(piece.level);
    paintPiece(
      context,
      {
        level: piece.level,
        x: piece.x,
        y: piece.y,
        radius,
        topY: piece.y - radius,
        image: null,
        selected: false,
        showBadge: true,
      },
      () => {
        context.beginPath();
        context.arc(piece.x, piece.y, radius, 0, Math.PI * 2);
      },
    );
  }
}
