import { formatValue } from '../game/levels';

const POPUP_SECONDS = 0.8;
const POPUP_RISE = 34;
const RING_SECONDS = 0.32;
const RING_GROWTH = 0.35;
const POPUP_FONT = '700 {size}px system-ui, -apple-system, "Segoe UI", sans-serif';
const POPUP_SIZE = 18;
const POPUP_TEXT = '#1F2633';
const POPUP_HALO = 'rgba(255, 255, 255, 0.9)';
const RING_RGB = '31, 95, 209';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface Effect {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly label: string;
  elapsed: number;
}

function easeOutQuart(progress: number): number {
  return 1 - (1 - progress) ** 4;
}

export class MergeEffects {
  private effects: Effect[] = [];
  private readonly reducedMotion: MediaQueryList = window.matchMedia(REDUCED_MOTION_QUERY);

  add(x: number, y: number, radius: number, points: number): void {
    this.effects.push({ x, y, radius, label: `+${formatValue(points)}`, elapsed: 0 });
  }

  clear(): void {
    this.effects = [];
  }

  update(seconds: number): void {
    for (const effect of this.effects) {
      effect.elapsed += seconds;
    }
    this.effects = this.effects.filter((effect: Effect) => effect.elapsed < POPUP_SECONDS);
  }

  draw(context: CanvasRenderingContext2D): void {
    const still = this.reducedMotion.matches;
    for (const effect of this.effects) {
      if (!still && effect.elapsed < RING_SECONDS) {
        this.drawRing(context, effect);
      }
      this.drawPopup(context, effect, still);
    }
  }

  private drawRing(context: CanvasRenderingContext2D, effect: Effect): void {
    const progress = easeOutQuart(effect.elapsed / RING_SECONDS);
    context.strokeStyle = `rgba(${RING_RGB}, ${(0.45 * (1 - progress)).toFixed(3)})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(effect.x, effect.y, effect.radius * (1 + RING_GROWTH * progress), 0, Math.PI * 2);
    context.stroke();
  }

  private drawPopup(context: CanvasRenderingContext2D, effect: Effect, still: boolean): void {
    const progress = effect.elapsed / POPUP_SECONDS;
    const lift = still ? 0 : POPUP_RISE * easeOutQuart(progress);
    const y = effect.y - effect.radius * 0.4 - lift;
    context.globalAlpha = 1 - progress ** 2;
    context.font = POPUP_FONT.replace('{size}', String(POPUP_SIZE));
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 4;
    context.strokeStyle = POPUP_HALO;
    context.strokeText(effect.label, effect.x, y);
    context.fillStyle = POPUP_TEXT;
    context.fillText(effect.label, effect.x, y);
    context.globalAlpha = 1;
  }
}
