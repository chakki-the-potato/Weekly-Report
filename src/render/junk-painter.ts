const JUNK_BASE = '#C9CED6';
const JUNK_HATCH = 'rgba(94, 102, 117, 0.35)';
export const JUNK_OUTLINE = '#5E6675';
const HATCH_SPACING = 10;
const HATCH_WIDTH = 4;

export interface JunkFrame {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export function paintJunkSkin(context: CanvasRenderingContext2D, frame: JunkFrame): void {
  context.fillStyle = JUNK_BASE;
  context.fillRect(frame.x - frame.radius, frame.y - frame.radius, frame.radius * 2, frame.radius * 2);
  context.strokeStyle = JUNK_HATCH;
  context.lineWidth = HATCH_WIDTH;
  const reach = frame.radius * 2;
  context.beginPath();
  for (let offset = -reach; offset <= reach; offset += HATCH_SPACING) {
    context.moveTo(frame.x + offset - reach, frame.y + reach);
    context.lineTo(frame.x + offset + reach, frame.y - reach);
  }
  context.stroke();
}
