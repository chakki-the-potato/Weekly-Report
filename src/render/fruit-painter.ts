import { fruitOf, type FruitSkin, type FruitTopper } from './fruit-skins';

const HIGHLIGHT = 'rgba(255, 255, 255, 0.38)';
const SHADE_TOP = 'rgba(0, 0, 0, 0)';
const SHADE_BOTTOM = 'rgba(0, 0, 0, 0.16)';
const LIGHT_SPECK = 'rgba(255, 255, 255, 0.32)';
const DARK_SPECK = 'rgba(0, 0, 0, 0.2)';
const BLUSH = 'rgba(226, 72, 48, 0.5)';
const BLUSH_CLEAR = 'rgba(226, 72, 48, 0)';
const STEM = '#6B4A2B';
const LEAF = '#4E9A35';
const CROWN = 'rgba(20, 24, 40, 0.55)';
const SPECK_COUNT = 14;
const FUZZ_COUNT = 34;
const FIBER_COUNT = 22;
const GOLDEN_ANGLE = 2.399963;

export interface FruitFrame {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly topY: number;
}

function scatter(index: number, count: number, radius: number): { dx: number; dy: number } {
  const spread = Math.sqrt((index + 0.5) / count) * radius * 0.8;
  const angle = index * GOLDEN_ANGLE;
  return { dx: Math.cos(angle) * spread, dy: Math.sin(angle) * spread };
}

function paintTexture(context: CanvasRenderingContext2D, skin: FruitSkin, frame: FruitFrame): void {
  const { x, y, radius } = frame;
  switch (skin.texture) {
    case 'dots':
    case 'bloom': {
      context.fillStyle = LIGHT_SPECK;
      const size = radius * (skin.texture === 'dots' ? 0.045 : 0.12);
      for (let index = 0; index < SPECK_COUNT; index += 1) {
        const { dx, dy } = scatter(index, SPECK_COUNT, radius);
        context.beginPath();
        context.arc(x + dx, y + dy, size, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    case 'fuzz':
    case 'fibers': {
      context.strokeStyle = skin.texture === 'fuzz' ? DARK_SPECK : LIGHT_SPECK;
      context.lineWidth = Math.max(1, radius * 0.03);
      context.lineCap = 'round';
      const count = skin.texture === 'fuzz' ? FUZZ_COUNT : FIBER_COUNT;
      const length = radius * (skin.texture === 'fuzz' ? 0.05 : 0.16);
      for (let index = 0; index < count; index += 1) {
        const { dx, dy } = scatter(index, count, radius);
        const tilt = index * 1.7;
        context.beginPath();
        context.moveTo(x + dx, y + dy);
        context.lineTo(x + dx + Math.cos(tilt) * length, y + dy + Math.sin(tilt) * length);
        context.stroke();
      }
      return;
    }
    case 'spikes': {
      context.fillStyle = DARK_SPECK;
      const size = radius * 0.08;
      for (let index = 0; index < SPECK_COUNT * 2; index += 1) {
        const { dx, dy } = scatter(index, SPECK_COUNT * 2, radius);
        context.beginPath();
        context.moveTo(x + dx, y + dy - size);
        context.lineTo(x + dx + size * 0.8, y + dy + size * 0.6);
        context.lineTo(x + dx - size * 0.8, y + dy + size * 0.6);
        context.closePath();
        context.fill();
      }
      return;
    }
    case 'cleft': {
      context.strokeStyle = skin.outline;
      context.globalAlpha = 0.45;
      context.lineWidth = Math.max(1.5, radius * 0.05);
      context.beginPath();
      context.moveTo(x + radius * 0.05, y - radius);
      context.quadraticCurveTo(x - radius * 0.3, y - radius * 0.2, x + radius * 0.05, y + radius * 0.5);
      context.stroke();
      context.globalAlpha = 1;
      return;
    }
    case 'blush': {
      const gradient = context.createRadialGradient(
        x + radius * 0.45,
        y - radius * 0.3,
        0,
        x + radius * 0.45,
        y - radius * 0.3,
        radius * 0.9,
      );
      gradient.addColorStop(0, BLUSH);
      gradient.addColorStop(1, BLUSH_CLEAR);
      context.fillStyle = gradient;
      context.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
      return;
    }
    case 'sheen':
      return;
  }
}

export function paintFruitSkin(
  context: CanvasRenderingContext2D,
  level: number,
  frame: FruitFrame,
): void {
  const skin = fruitOf(level);
  const { x, y, radius } = frame;
  context.fillStyle = skin.body;
  context.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
  paintTexture(context, skin, frame);
  const shade = context.createLinearGradient(x, y - radius, x, y + radius * 1.2);
  shade.addColorStop(0, SHADE_TOP);
  shade.addColorStop(1, SHADE_BOTTOM);
  context.fillStyle = shade;
  context.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
  context.fillStyle = HIGHLIGHT;
  context.beginPath();
  context.ellipse(x - radius * 0.38, y - radius * 0.42, radius * 0.26, radius * 0.15, -0.6, 0, Math.PI * 2);
  context.fill();
}

export function outlineColorOf(level: number): string {
  return fruitOf(level).outline;
}

function paintStem(context: CanvasRenderingContext2D, frame: FruitFrame, withLeaf: boolean): void {
  const { x, topY, radius } = frame;
  const length = Math.max(4, radius * 0.24);
  context.strokeStyle = STEM;
  context.lineWidth = Math.max(2, radius * 0.07);
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(x, topY + radius * 0.06);
  context.quadraticCurveTo(x + length * 0.15, topY - length * 0.5, x + length * 0.35, topY - length);
  context.stroke();
  if (!withLeaf) {
    return;
  }
  context.fillStyle = LEAF;
  context.beginPath();
  context.ellipse(x + length * 0.75, topY - length * 0.55, length * 0.55, length * 0.26, -0.5, 0, Math.PI * 2);
  context.fill();
}

function paintCrown(context: CanvasRenderingContext2D, frame: FruitFrame): void {
  const { x, topY, radius } = frame;
  const centerY = topY + radius * 0.16;
  const outer = radius * 0.17;
  const inner = outer * 0.45;
  context.fillStyle = CROWN;
  context.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const reach = point % 2 === 0 ? outer : inner;
    const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(angle) * reach;
    const py = centerY + Math.sin(angle) * reach * 0.6;
    if (point === 0) {
      context.moveTo(px, py);
    } else {
      context.lineTo(px, py);
    }
  }
  context.closePath();
  context.fill();
}

function paintNub(context: CanvasRenderingContext2D, frame: FruitFrame): void {
  const { x, topY, radius } = frame;
  context.fillStyle = LEAF;
  context.beginPath();
  context.arc(x, topY + radius * 0.08, Math.max(2, radius * 0.06), 0, Math.PI * 2);
  context.fill();
}

export function paintFruitTopper(context: CanvasRenderingContext2D, level: number, frame: FruitFrame): void {
  const topper: FruitTopper = fruitOf(level).topper;
  switch (topper) {
    case 'stem':
      paintStem(context, frame, false);
      return;
    case 'leaf':
      paintStem(context, frame, true);
      return;
    case 'crown':
      paintCrown(context, frame);
      return;
    case 'nub':
      paintNub(context, frame);
      return;
    case 'none':
      return;
  }
}
