import { PHOTO_SPREAD } from '../render/piece-painter';
import { cropPhotoToDataUrl } from '../settings/image-files';
import type { CropRect } from '../settings/photo-entry';
import { requireElement } from './dom';

const STAGE = 280;
const CIRCLE = 200;
const FRAME = CIRCLE * PHOTO_SPREAD;
const CENTER = STAGE / 2;
const FRAME_START = CENTER - FRAME / 2;
const FRAME_END = CENTER + FRAME / 2;
const MAX_ZOOM = 4;
const KEY_STEP = 8;
const WHEEL_ZOOM_STEP = 0.0015;
const SHADE = 'rgba(15, 18, 26, 0.55)';
const RING = '#FFFFFF';

const PAN_KEYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [KEY_STEP, 0],
  ArrowRight: [-KEY_STEP, 0],
  ArrowUp: [0, KEY_STEP],
  ArrowDown: [0, -KEY_STEP],
};

export interface CropResult {
  readonly image: string;
  readonly crop: CropRect;
}

export class PhotoCropper {
  private readonly dialog: HTMLDialogElement = requireElement('crop-dialog', HTMLDialogElement);
  private readonly stage: HTMLCanvasElement = requireElement('crop-stage', HTMLCanvasElement);
  private readonly zoomInput: HTMLInputElement = requireElement('crop-zoom', HTMLInputElement);
  private readonly context: CanvasRenderingContext2D;
  private bitmap: ImageBitmap | null = null;
  private baseScale = 1;
  private zoom = 1;
  private offsetX = 0;
  private offsetY = 0;
  private dragFrom: { x: number; y: number } | null = null;
  private settle: ((result: CropResult | null) => void) | null = null;

  constructor() {
    const context = this.stage.getContext('2d');
    if (context === null) {
      throw new Error('사진 편집 캔버스를 만들 수 없습니다. 브라우저가 canvas를 지원하는지 확인하세요.');
    }
    this.context = context;
    this.zoomInput.max = String(MAX_ZOOM);
    this.stage.addEventListener('pointerdown', this.onPointerDown);
    this.stage.addEventListener('pointermove', this.onPointerMove);
    this.stage.addEventListener('pointerup', this.onPointerUp);
    this.stage.addEventListener('pointercancel', this.onPointerUp);
    this.stage.addEventListener('wheel', this.onWheel, { passive: false });
    this.stage.addEventListener('keydown', this.onKeyDown);
    this.zoomInput.addEventListener('input', () => this.setZoom(Number(this.zoomInput.value)));
    requireElement('crop-apply', HTMLButtonElement).addEventListener('click', () => this.apply());
    requireElement('crop-cancel', HTMLButtonElement).addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('close', () => this.finish(null));
  }

  crop(bitmap: ImageBitmap, previous: CropRect | null): Promise<CropResult | null> {
    this.bitmap = bitmap;
    this.baseScale = FRAME / Math.min(bitmap.width, bitmap.height);
    this.zoom = previous === null ? 1 : Math.min(Math.max(FRAME / previous.side / this.baseScale, 1), MAX_ZOOM);
    this.zoomInput.value = String(this.zoom);
    if (previous === null) {
      this.offsetX = CENTER - (bitmap.width * this.scale) / 2;
      this.offsetY = CENTER - (bitmap.height * this.scale) / 2;
    } else {
      this.offsetX = FRAME_START - previous.x * this.scale;
      this.offsetY = FRAME_START - previous.y * this.scale;
    }
    const ratio = window.devicePixelRatio;
    this.stage.width = Math.round(STAGE * ratio);
    this.stage.height = Math.round(STAGE * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.clampAndDraw();
    this.dialog.showModal();
    this.stage.focus();
    return new Promise((resolve: (result: CropResult | null) => void) => {
      this.settle = resolve;
    });
  }

  private get scale(): number {
    return this.baseScale * this.zoom;
  }

  private apply(): void {
    const bitmap = this.bitmap;
    if (bitmap === null) {
      return;
    }
    const scale = this.scale;
    const crop: CropRect = {
      x: (FRAME_START - this.offsetX) / scale,
      y: (FRAME_START - this.offsetY) / scale,
      side: FRAME / scale,
    };
    this.finish({ image: cropPhotoToDataUrl(bitmap, crop.x, crop.y, crop.side), crop });
    this.dialog.close();
  }

  private finish(result: CropResult | null): void {
    const settle = this.settle;
    this.settle = null;
    this.bitmap = null;
    this.dragFrom = null;
    settle?.(result);
  }

  private setZoom(zoom: number): void {
    const next = Math.min(Math.max(zoom, 1), MAX_ZOOM);
    const before = this.scale;
    const anchorX = (CENTER - this.offsetX) / before;
    const anchorY = (CENTER - this.offsetY) / before;
    this.zoom = next;
    this.zoomInput.value = String(next);
    this.offsetX = CENTER - anchorX * this.scale;
    this.offsetY = CENTER - anchorY * this.scale;
    this.clampAndDraw();
  }

  private moveBy(dx: number, dy: number): void {
    this.offsetX += dx;
    this.offsetY += dy;
    this.clampAndDraw();
  }

  private clampAndDraw(): void {
    const bitmap = this.bitmap;
    if (bitmap === null) {
      return;
    }
    const width = bitmap.width * this.scale;
    const height = bitmap.height * this.scale;
    this.offsetX = Math.min(Math.max(this.offsetX, FRAME_END - width), FRAME_START);
    this.offsetY = Math.min(Math.max(this.offsetY, FRAME_END - height), FRAME_START);
    this.draw();
  }

  private draw(): void {
    const bitmap = this.bitmap;
    const context = this.context;
    context.clearRect(0, 0, STAGE, STAGE);
    if (bitmap === null) {
      return;
    }
    context.drawImage(bitmap, this.offsetX, this.offsetY, bitmap.width * this.scale, bitmap.height * this.scale);
    context.fillStyle = SHADE;
    context.beginPath();
    context.rect(0, 0, STAGE, STAGE);
    context.arc(CENTER, CENTER, CIRCLE / 2, 0, Math.PI * 2, true);
    context.fill('evenodd');
    context.strokeStyle = RING;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(CENTER, CENTER, CIRCLE / 2, 0, Math.PI * 2);
    context.stroke();
  }

  private toStage(event: PointerEvent): { x: number; y: number } {
    const rect = this.stage.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * STAGE) / rect.width,
      y: ((event.clientY - rect.top) * STAGE) / rect.height,
    };
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.dragFrom = this.toStage(event);
    this.stage.setPointerCapture(event.pointerId);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.dragFrom === null) {
      return;
    }
    const point = this.toStage(event);
    this.moveBy(point.x - this.dragFrom.x, point.y - this.dragFrom.y);
    this.dragFrom = point;
  };

  private readonly onPointerUp = (): void => {
    this.dragFrom = null;
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    this.setZoom(this.zoom * (1 - event.deltaY * WHEEL_ZOOM_STEP));
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const step = PAN_KEYS[event.key];
    if (step !== undefined) {
      event.preventDefault();
      this.moveBy(step[0], step[1]);
    }
  };
}
