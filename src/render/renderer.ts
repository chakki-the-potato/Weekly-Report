import { RIM_COS, RIM_POINTS, RIM_SIN, type Blob } from '../game/blob';
import type { Bounds } from '../game/board';
import { dangerLevel, paintTray } from './danger-line';
import { paintDropGuide } from './drop-guide';
import type { MergeEffects } from './merge-effects';
import { paintPiece } from './piece-painter';

const TOP_RIM_INDEX = (RIM_POINTS * 3) / 4;

export type ImageLookup = (level: number) => HTMLImageElement | null;

export interface Scene {
  readonly blobs: readonly Blob[];
  readonly imageOf: ImageLookup;
  readonly grabbedId: number | null;
  readonly effects: MergeEffects;
}

const MODE_ORDER: Record<Blob['mode'], number> = { free: 0, held: 1, grabbed: 2 };

export class Renderer {
  private readonly context: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly bounds: Bounds,
  ) {
    const context = canvas.getContext('2d');
    if (context === null) {
      throw new Error('2D 캔버스를 만들 수 없습니다. 브라우저가 canvas를 지원하는지 확인하세요.');
    }
    this.context = context;
    this.resize();
  }

  resize(): void {
    const ratio = window.devicePixelRatio;
    this.canvas.width = Math.round(this.bounds.width * ratio);
    this.canvas.height = Math.round(this.bounds.height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  draw(scene: Scene): void {
    const context = this.context;
    context.clearRect(0, 0, this.bounds.width, this.bounds.height);
    paintTray(context, this.bounds, dangerLevel(scene.blobs));
    paintDropGuide(context, scene.blobs, scene.grabbedId, this.bounds);
    const ordered = [...scene.blobs].sort(
      (a: Blob, b: Blob) => MODE_ORDER[a.mode] - MODE_ORDER[b.mode],
    );
    for (const blob of ordered) {
      paintPiece(
        context,
        {
          level: blob.level,
          x: blob.x,
          y: blob.y,
          radius: blob.radius,
          topY: blob.y - blob.rim[TOP_RIM_INDEX],
          image: blob.kind === 'junk' ? null : scene.imageOf(blob.level),
          selected: blob.id === scene.grabbedId,
          showBadge: true,
          kind: blob.kind,
          attack: blob.attack,
        },
        () => this.tracePath(blob),
      );
    }
    scene.effects.draw(context);
  }

  private tracePath(blob: Blob): void {
    const context = this.context;
    const pointX = (index: number): number => blob.x + RIM_COS[index] * blob.rim[index];
    const pointY = (index: number): number => blob.y + RIM_SIN[index] * blob.rim[index];
    const last = RIM_POINTS - 1;
    context.beginPath();
    context.moveTo((pointX(last) + pointX(0)) / 2, (pointY(last) + pointY(0)) / 2);
    for (let index = 0; index < RIM_POINTS; index += 1) {
      const next = (index + 1) % RIM_POINTS;
      context.quadraticCurveTo(
        pointX(index),
        pointY(index),
        (pointX(index) + pointX(next)) / 2,
        (pointY(index) + pointY(next)) / 2,
      );
    }
    context.closePath();
  }
}
