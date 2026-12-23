import type { Bounds } from '../game/board';

const PRIMARY_BUTTON = 0;

export interface PointerTarget {
  grabAt(x: number, y: number): boolean;
  moveGrab(x: number, y: number): void;
  releaseGrab(): void;
}

export function attachPointerControls(
  canvas: HTMLCanvasElement,
  bounds: Bounds,
  target: PointerTarget,
): () => void {
  let activePointer: number | null = null;

  const toBoard = (event: PointerEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * bounds.width) / rect.width,
      y: ((event.clientY - rect.top) * bounds.height) / rect.height,
    };
  };

  const onDown = (event: PointerEvent): void => {
    if (activePointer !== null || event.button !== PRIMARY_BUTTON) {
      return;
    }
    const point = toBoard(event);
    if (target.grabAt(point.x, point.y)) {
      activePointer = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
    }
  };

  const onMove = (event: PointerEvent): void => {
    if (event.pointerId !== activePointer) {
      return;
    }
    const point = toBoard(event);
    target.moveGrab(point.x, point.y);
  };

  const onUp = (event: PointerEvent): void => {
    if (event.pointerId !== activePointer) {
      return;
    }
    activePointer = null;
    target.releaseGrab();
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  return (): void => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
  };
}
