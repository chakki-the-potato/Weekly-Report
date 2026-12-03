import { formatValue, valueOf } from '../game/levels';
import { paintAttackBadge } from './attack-badge';
import { outlineColorOf, paintFruitSkin, paintFruitTopper } from './fruit-painter';
import { JUNK_OUTLINE, paintJunkSkin } from './junk-painter';

const SELECTED_OUTLINE = '#1F5FD1';
const PHOTO_OUTLINE = '#2B303B';
const OUTLINE_WIDTH = 2;
const SELECTED_OUTLINE_WIDTH = 4;
export const PHOTO_SPREAD = 1.3;
const BADGE_FILL = 'rgba(22, 26, 36, 0.78)';
const BADGE_TEXT = '#FFFFFF';
const BADGE_FONT = '700 {size}px system-ui, -apple-system, "Segoe UI", sans-serif';
const BADGE_MIN_FONT = 10;
const BADGE_MAX_FONT = 22;
const BADGE_FONT_RATIO = 0.34;
const BADGE_PADDING = 0.42;
const BADGE_LOW_RATIO = 0.36;
const SMALL_PIECE_RADIUS = 30;

export interface PieceSpec {
  readonly level: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly topY: number;
  readonly image: HTMLImageElement | null;
  readonly selected: boolean;
  readonly showBadge: boolean;
  readonly kind?: 'fruit' | 'junk';
  readonly attack?: boolean;
}

function paintBadge(context: CanvasRenderingContext2D, piece: PieceSpec): void {
  const text = formatValue(valueOf(piece.level));
  const size = Math.min(Math.max(piece.radius * BADGE_FONT_RATIO, BADGE_MIN_FONT), BADGE_MAX_FONT);
  const centerY = piece.radius < SMALL_PIECE_RADIUS ? piece.y : piece.y + piece.radius * BADGE_LOW_RATIO;
  context.font = BADGE_FONT.replace('{size}', String(size));
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const width = context.measureText(text).width + size * BADGE_PADDING * 2;
  const height = size * (1 + BADGE_PADDING);
  context.fillStyle = BADGE_FILL;
  context.beginPath();
  context.roundRect(piece.x - width / 2, centerY - height / 2, width, height, height / 2);
  context.fill();
  context.fillStyle = BADGE_TEXT;
  context.fillText(text, piece.x, centerY + size * 0.04);
}

export function paintPiece(
  context: CanvasRenderingContext2D,
  piece: PieceSpec,
  tracePath: () => void,
): void {
  const frame = { x: piece.x, y: piece.y, radius: piece.radius, topY: piece.topY };
  const isJunk = piece.kind === 'junk';
  context.save();
  tracePath();
  context.clip();
  if (isJunk) {
    paintJunkSkin(context, frame);
  } else if (piece.image === null) {
    paintFruitSkin(context, piece.level, frame);
  } else {
    const side = piece.radius * PHOTO_SPREAD * 2;
    context.drawImage(piece.image, piece.x - side / 2, piece.y - side / 2, side, side);
  }
  context.restore();
  tracePath();
  context.lineJoin = 'round';
  context.lineWidth = piece.selected ? SELECTED_OUTLINE_WIDTH : OUTLINE_WIDTH;
  if (piece.selected) {
    context.strokeStyle = SELECTED_OUTLINE;
  } else if (isJunk) {
    context.strokeStyle = JUNK_OUTLINE;
  } else {
    context.strokeStyle = piece.image === null ? outlineColorOf(piece.level) : PHOTO_OUTLINE;
  }
  context.stroke();
  if (!isJunk && piece.image === null) {
    paintFruitTopper(context, piece.level, frame);
  }
  if (piece.showBadge || isJunk) {
    paintBadge(context, piece);
  }
  if (piece.attack === true) {
    paintAttackBadge(context, frame);
  }
}
