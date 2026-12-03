const ATTACK_FILL = '#C2362F';
const ATTACK_STROKE = '#FFFFFF';
const ATTACK_MIN_RADIUS = 8;
const ATTACK_RADIUS_RATIO = 0.32;
const ATTACK_ANGLE = -Math.PI / 4;
const ARROW_REACH = 0.4;
const ARROW_HEAD = 0.4;
const ARROW_WIDTH_RATIO = 0.2;
const RING_WIDTH_RATIO = 0.2;

export interface AttackFrame {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export function paintAttackBadge(context: CanvasRenderingContext2D, piece: AttackFrame): void {
  const size = Math.max(ATTACK_MIN_RADIUS, piece.radius * ATTACK_RADIUS_RATIO);
  const centerX = piece.x + Math.cos(ATTACK_ANGLE) * piece.radius;
  const centerY = piece.y + Math.sin(ATTACK_ANGLE) * piece.radius;
  const reach = size * ARROW_REACH;
  const head = size * ARROW_HEAD;
  context.save();
  context.beginPath();
  context.arc(centerX, centerY, size, 0, Math.PI * 2);
  context.fillStyle = ATTACK_FILL;
  context.fill();
  context.lineWidth = size * RING_WIDTH_RATIO;
  context.strokeStyle = ATTACK_STROKE;
  context.stroke();
  context.lineWidth = size * ARROW_WIDTH_RATIO;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(centerX - reach, centerY + reach);
  context.lineTo(centerX + reach, centerY - reach);
  context.moveTo(centerX + reach - head, centerY - reach);
  context.lineTo(centerX + reach, centerY - reach);
  context.lineTo(centerX + reach, centerY - reach + head);
  context.stroke();
  context.restore();
}
