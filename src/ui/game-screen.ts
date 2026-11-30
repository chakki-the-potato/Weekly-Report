import { BOARD } from '../game/board';
import { Game, type MergeEvent } from '../game/game';
import { assignPhotos } from '../game/photo-assignment';
import { attachPointerControls } from '../input/pointer-controller';
import { MergeEffects } from '../render/merge-effects';
import { Renderer } from '../render/renderer';
import { requireElement } from './dom';

const MILLISECONDS = 1000;
const LEAVE_VALUE = 'leave';
const RECORD_NOTE_CLASS = 'overlay__note--record';
const NUMBER_LOCALE = 'ko-KR';

export interface GameScreenHost {
  best(): number;
  exit(): void;
  finished(score: number): void;
}

export class GameScreen {
  private readonly canvas: HTMLCanvasElement = requireElement('game-canvas', HTMLCanvasElement);
  private readonly scoreOutput: HTMLOutputElement = requireElement('game-score', HTMLOutputElement);
  private readonly bestOutput: HTMLSpanElement = requireElement('game-best', HTMLSpanElement);
  private readonly overlay: HTMLDivElement = requireElement('game-over', HTMLDivElement);
  private readonly overlayScore: HTMLParagraphElement = requireElement('game-over-score', HTMLParagraphElement);
  private readonly overlayNote: HTMLParagraphElement = requireElement('game-over-note', HTMLParagraphElement);
  private readonly exitDialog: HTMLDialogElement = requireElement('exit-dialog', HTMLDialogElement);
  private readonly renderer: Renderer = new Renderer(this.canvas, BOARD);
  private readonly effects: MergeEffects = new MergeEffects();
  private game: Game | null = null;
  private isOver = false;
  private detachPointer: (() => void) | null = null;
  private frameId: number | null = null;
  private lastTime = 0;
  private startingBest = 0;
  private images: readonly HTMLImageElement[] = [];
  private assignment: Map<number, number> = new Map<number, number>();

  constructor(private readonly host: GameScreenHost) {
    requireElement('game-exit', HTMLButtonElement).addEventListener('click', () => this.requestExit());
    requireElement('game-home', HTMLButtonElement).addEventListener('click', () => this.leave());
    requireElement('game-retry', HTMLButtonElement).addEventListener('click', () => this.start(this.images));
    this.exitDialog.addEventListener('close', () => {
      if (this.exitDialog.returnValue === LEAVE_VALUE) {
        this.leave();
      }
    });
  }

  start(images: readonly HTMLImageElement[]): void {
    this.stop();
    this.images = images;
    this.assignment = assignPhotos(images.length, Math.random);
    this.isOver = false;
    this.overlay.hidden = true;
    this.effects.clear();
    this.startingBest = this.host.best();
    this.showScore(0);
    const game = new Game(BOARD, Math.random, {
      scoreChanged: (score: number) => this.showScore(score),
      finished: (score: number) => this.showFinished(score),
      merged: (event: MergeEvent) => this.effects.add(event.x, event.y, event.radius, event.points),
    });
    this.game = game;
    this.detachPointer = attachPointerControls(this.canvas, BOARD, game);
    this.renderer.resize();
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  pause(): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
  }

  resume(): void {
    if (this.game === null || this.frameId !== null) {
      return;
    }
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.pause();
    if (this.detachPointer !== null) {
      this.detachPointer();
      this.detachPointer = null;
    }
    this.game = null;
  }

  private readonly tick = (time: number): void => {
    const game = this.game;
    if (game === null) {
      return;
    }
    const seconds = (time - this.lastTime) / MILLISECONDS;
    this.lastTime = time;
    game.update(seconds);
    this.effects.update(seconds);
    this.renderer.draw({
      blobs: game.blobs,
      imageOf: this.imageOf,
      grabbedId: game.grabbedId,
      effects: this.effects,
    });
    this.frameId = requestAnimationFrame(this.tick);
  };

  private readonly imageOf = (level: number): HTMLImageElement | null => {
    const index = this.assignment.get(level);
    return index === undefined ? null : this.images[index];
  };

  private requestExit(): void {
    if (this.isOver) {
      this.leave();
      return;
    }
    this.exitDialog.returnValue = '';
    this.exitDialog.showModal();
  }

  private leave(): void {
    this.stop();
    this.host.exit();
  }

  private showScore(score: number): void {
    this.scoreOutput.textContent = score.toLocaleString(NUMBER_LOCALE);
    this.bestOutput.textContent = Math.max(score, this.startingBest).toLocaleString(NUMBER_LOCALE);
  }

  private showFinished(score: number): void {
    this.isOver = true;
    const isRecord = score > this.startingBest;
    this.overlayScore.textContent = score.toLocaleString(NUMBER_LOCALE);
    this.overlayNote.textContent = isRecord
      ? '최고 점수를 새로 세웠습니다'
      : `최고 점수 ${this.startingBest.toLocaleString(NUMBER_LOCALE)}`;
    this.overlayNote.classList.toggle(RECORD_NOTE_CLASS, isRecord);
    this.overlay.hidden = false;
    this.host.finished(score);
  }
}
