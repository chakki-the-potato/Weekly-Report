import { BOARD } from '../game/board';
import { Game, type MergeEvent } from '../game/game';
import { assignPhotos } from '../game/photo-assignment';
import { nextRankOf, rankNameKey, rankOf } from '../game/rank';
import { formatNumber, t } from '../i18n/i18n';
import { attachPointerControls } from '../input/pointer-controller';
import { MergeEffects } from '../render/merge-effects';
import { Renderer } from '../render/renderer';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';
import { RunFunnel } from './run-funnel';
import { ScorePosting } from './score-posting';

const MILLISECONDS = 1000;
const LEAVE_VALUE = 'leave';
const RECORD_NOTE_CLASS = 'overlay__note--record';

export interface GameScreenHost {
  best(): number;
  exit(): void;
  finished(score: number): void;
  share(score: number): void;
  challenge(): number | null;
  nickname(): string;
  ranking(highlightId: number | null): void;
}

export class GameScreen {
  private readonly canvas: HTMLCanvasElement = requireElement('game-canvas', HTMLCanvasElement);
  private readonly scoreOutput: HTMLOutputElement = requireElement('game-score', HTMLOutputElement);
  private readonly bestOutput: HTMLSpanElement = requireElement('game-best', HTMLSpanElement);
  private readonly overlay: HTMLDivElement = requireElement('game-over', HTMLDivElement);
  private readonly overlayScore: HTMLParagraphElement = requireElement('game-over-score', HTMLParagraphElement);
  private readonly overlayNote: HTMLParagraphElement = requireElement('game-over-note', HTMLParagraphElement);
  private readonly overlayRank: HTMLParagraphElement = requireElement('game-over-rank', HTMLParagraphElement);
  private readonly overlayNext: HTMLParagraphElement = requireElement('game-over-next', HTMLParagraphElement);
  private readonly overlayChallenge: HTMLParagraphElement = requireElement('game-over-challenge', HTMLParagraphElement);
  private readonly exitDialog: HTMLDialogElement = requireElement('exit-dialog', HTMLDialogElement);
  private readonly renderer: Renderer = new Renderer(this.canvas, BOARD);
  private readonly effects: MergeEffects = new MergeEffects();
  private readonly posting: ScorePosting = new ScorePosting();
  private readonly funnel: RunFunnel = new RunFunnel();
  private game: Game | null = null;
  private isOver = false;
  private detachPointer: (() => void) | null = null;
  private frameId: number | null = null;
  private lastTime = 0;
  private startingBest = 0;
  private finalScore = 0;
  private images: readonly HTMLImageElement[] = [];
  private assignment: Map<number, number> = new Map<number, number>();

  constructor(private readonly host: GameScreenHost) {
    requireElement('game-exit', HTMLButtonElement).addEventListener('click', () => this.requestExit());
    requireElement('game-home', HTMLButtonElement).addEventListener('click', () => this.leave());
    requireElement('game-retry', HTMLButtonElement).addEventListener('click', () => this.start(this.images));
    requireElement('game-share', HTMLButtonElement).addEventListener('click', () => this.host.share(this.finalScore));
    requireElement('game-ranking', HTMLButtonElement).addEventListener('click', () =>
      this.host.ranking(this.posting.currentId),
    );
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
    this.posting.begin();
    this.effects.clear();
    this.startingBest = this.host.best();
    this.showScore(0);
    trackEvent('game_start');
    this.funnel.begin();
    const game = new Game(BOARD, Math.random, {
      scoreChanged: (score: number) => this.showScore(score),
      finished: (score: number) => this.showFinished(score),
      merged: (event: MergeEvent) => {
        this.effects.add(event.x, event.y, event.radius, event.points);
        this.funnel.merged();
      },
    });
    this.game = game;
    this.detachPointer = attachPointerControls(this.canvas, BOARD, {
      grabAt: (x: number, y: number) => game.grabAt(x, y),
      moveGrab: (x: number, y: number) => game.moveGrab(x, y),
      releaseGrab: () => {
        game.releaseGrab();
        this.funnel.dropped();
      },
    });
    this.renderer.resize();
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  lastSubmittedId(): number | null {
    return this.posting.lastId;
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
    this.scoreOutput.textContent = formatNumber(score);
    this.bestOutput.textContent = formatNumber(Math.max(score, this.startingBest));
  }

  private showFinished(score: number): void {
    this.isOver = true;
    const isRecord = score > this.startingBest;
    this.overlayScore.textContent = formatNumber(score);
    this.overlayNote.textContent = isRecord
      ? t('newRecord')
      : t('bestScore', { score: formatNumber(this.startingBest) });
    this.overlayNote.classList.toggle(RECORD_NOTE_CLASS, isRecord);
    this.finalScore = score;
    this.showRank(score);
    this.showChallenge(score);
    this.posting.post(this.host.nickname(), score);
    this.overlay.hidden = false;
    this.host.finished(score);
    trackEvent('game_over', { rank: rankOf(score).key });
  }

  private showRank(score: number): void {
    this.overlayRank.textContent = t(rankNameKey(rankOf(score)));
    const next = nextRankOf(score);
    this.overlayNext.textContent =
      next === null
        ? t('rankTop')
        : t('rankNext', { rank: t(rankNameKey(next)), score: formatNumber(next.minScore) });
  }

  private showChallenge(score: number): void {
    const challenge = this.host.challenge();
    this.overlayChallenge.hidden = challenge === null;
    if (challenge === null) {
      return;
    }
    this.overlayChallenge.textContent =
      score > challenge
        ? t('challengeWon', { score: formatNumber(challenge) })
        : t('challengeLost', { gap: formatNumber(challenge - score) });
  }
}
