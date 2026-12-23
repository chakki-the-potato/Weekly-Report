import { BOARD } from '../game/board';
import type { MergeEvent } from '../game/game';
import { assignPhotos } from '../game/photo-assignment';
import { rankOf } from '../game/rank';
import { t } from '../i18n/i18n';
import { attachPointerControls } from '../input/pointer-controller';
import { MergeEffects } from '../render/merge-effects';
import { Renderer } from '../render/renderer';
import { clearRun, type RunStart } from '../solo/run-save';
import { photoSeed } from '../solo/run-seed';
import { SoloRun, type RunResult } from '../solo/solo-run';
import { mulberry32 } from '../versus/seeded-random';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';
import { FirstRunGuide } from './first-run-guide';
import { GameOverPanel } from './game-over-panel';
import { NicknameForm } from './nickname-form';
import { RunFunnel } from './run-funnel';
import { RunMilestones } from './run-milestones';
import { ScoreBar } from './score-bar';
import { ScorePosting } from './score-posting';

const MILLISECONDS = 1000;
const LEAVE_VALUE = 'leave';
const FINISH_VALUE = 'finish';

export interface GameScreenHost {
  best(): number;
  runAfter(last: RunResult): RunStart;
  exit(): void;
  finished(run: RunResult): void;
  share(score: number, seed: number): void;
  nickname(): string;
  setNickname(nickname: string): void;
  ranking(highlightId: number | null): void;
}

export class GameScreen {
  private readonly canvas: HTMLCanvasElement = requireElement('game-canvas', HTMLCanvasElement);
  private readonly exitDialog: HTMLDialogElement = requireElement('exit-dialog', HTMLDialogElement);
  private readonly exitText: HTMLParagraphElement = requireElement('exit-dialog-text', HTMLParagraphElement);
  private readonly exitLeave: HTMLButtonElement = requireElement('exit-leave', HTMLButtonElement);
  private readonly renderer: Renderer = new Renderer(this.canvas, BOARD);
  private readonly effects: MergeEffects = new MergeEffects();
  private readonly scoreBar: ScoreBar = new ScoreBar();
  private readonly result: GameOverPanel = new GameOverPanel();
  private readonly nicknameForm: NicknameForm = new NicknameForm((nickname: string) => this.postAs(nickname));
  private readonly posting: ScorePosting = new ScorePosting(() => this.nicknameForm.askAgain(this.host.nickname()));
  private readonly funnel: RunFunnel = new RunFunnel();
  private readonly guide: FirstRunGuide = new FirstRunGuide();
  private readonly milestones: RunMilestones = new RunMilestones();
  private run: SoloRun | null = null;
  private detachPointer: (() => void) | null = null;
  private frameId: number | null = null;
  private lastTime = 0;
  private startingBest = 0;
  private images: readonly HTMLImageElement[] = [];
  private assignment: Map<number, number> = new Map<number, number>();

  constructor(private readonly host: GameScreenHost) {
    requireElement('game-exit', HTMLButtonElement).addEventListener('click', () => this.requestExit());
    requireElement('game-home', HTMLButtonElement).addEventListener('click', () => this.leave());
    requireElement('game-retry', HTMLButtonElement).addEventListener('click', () => this.playAgain());
    requireElement('game-share', HTMLButtonElement).addEventListener('click', () => this.share());
    requireElement('game-ranking', HTMLButtonElement).addEventListener('click', () =>
      this.host.ranking(this.posting.currentId),
    );
    this.exitDialog.addEventListener('close', () => this.answerExit(this.exitDialog.returnValue));
  }

  start(images: readonly HTMLImageElement[], start: RunStart): void {
    this.stop();
    const isResumed = start.sync !== null;
    const run = new SoloRun(start, {
      scoreChanged: (score: number) => {
        this.showScore(score);
        this.milestones.scored(score);
      },
      finished: () => this.showFinished(run.result),
      merged: (event: MergeEvent) => {
        this.effects.add(event.x, event.y, event.radius, event.points);
        this.funnel.merged();
        this.guide.merged();
      },
    });
    const { game } = run;
    this.run = run;
    this.images = images;
    this.assignment = assignPhotos(images.length, mulberry32(photoSeed(run.seed)));
    this.startingBest = this.host.best();
    this.result.hide();
    this.nicknameForm.hide();
    this.effects.clear();
    this.posting.begin(start.ticket);
    this.milestones.begin(game.currentScore, run.target);
    this.funnel.begin(isResumed);
    this.guide.begin();
    this.showScore(game.currentScore);
    trackEvent(isResumed ? 'run_resume' : 'game_start');
    this.renderer.resize();
    this.resume();
  }

  lastSubmittedId(): number | null {
    return this.posting.lastId;
  }

  pause(): void {
    this.halt();
    this.save();
  }

  resume(): void {
    const run = this.run;
    if (run === null || this.frameId !== null) {
      return;
    }
    this.detachPointer = attachPointerControls(this.canvas, BOARD, {
      grabAt: (x: number, y: number) => run.game.grabAt(x, y),
      moveGrab: (x: number, y: number) => run.game.moveGrab(x, y),
      releaseGrab: () => {
        run.releaseGrab();
        this.funnel.dropped();
        this.guide.dropped();
      },
    });
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
  }

  save(): boolean {
    const run = this.run;
    if (run === null || run.game.finished || run.game.currentScore === 0) {
      return false;
    }
    return run.save(this.posting.currentTicket);
  }

  stop(): void {
    this.pause();
    this.guide.stop();
    this.run = null;
  }

  private halt(): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
    if (this.detachPointer !== null) {
      this.detachPointer();
      this.detachPointer = null;
      this.run?.game.cancelGrab();
    }
  }

  private readonly tick = (time: number): void => {
    const run = this.run;
    if (run === null) {
      return;
    }
    const seconds = (time - this.lastTime) / MILLISECONDS;
    this.lastTime = time;
    run.game.update(seconds);
    this.effects.update(seconds);
    this.renderer.draw({
      blobs: run.game.blobs,
      imageOf: this.imageOf,
      grabbedId: run.game.grabbedId,
      effects: this.effects,
    });
    this.frameId = requestAnimationFrame(this.tick);
  };

  private readonly imageOf = (level: number): HTMLImageElement | null => {
    const index = this.assignment.get(level);
    return index === undefined ? null : this.images[index];
  };

  private requestExit(): void {
    const run = this.run;
    if (run === null || run.game.finished || run.game.currentScore === 0) {
      this.leave();
      return;
    }
    this.halt();
    const isSaved = this.save();
    this.exitText.textContent = t(isSaved ? 'exitDialogText' : 'exitDialogUnsaved');
    this.exitLeave.textContent = t(isSaved ? 'exitSave' : 'exitGame');
    this.exitDialog.returnValue = '';
    this.exitDialog.showModal();
  }

  private answerExit(answer: string): void {
    if (answer === LEAVE_VALUE) {
      this.leave();
      return;
    }
    this.resume();
    if (answer === FINISH_VALUE) {
      this.run?.game.finish();
    }
  }

  private leave(): void {
    this.stop();
    this.host.exit();
  }

  private playAgain(): void {
    if (this.run !== null) {
      this.start(this.images, this.host.runAfter(this.run.result));
    }
  }

  private showScore(score: number): void {
    this.scoreBar.show(score, this.startingBest, this.run?.target ?? null);
  }

  private showFinished(ended: RunResult): void {
    const { score, target } = ended;
    const nickname = this.host.nickname();
    clearRun(ended);
    this.guide.stop();
    this.milestones.stop();
    this.result.show({ score, previousBest: this.startingBest, target });
    this.posting.post(nickname, score);
    if (nickname === '' && score > 0) {
      this.nicknameForm.show(nickname);
    }
    this.host.finished(ended);
    trackEvent('game_over', { rank: rankOf(score).key });
    if (target !== null) {
      trackEvent('challenge_result', { result: score > target ? 'won' : 'lost' });
    }
  }

  private postAs(nickname: string): void {
    if (this.run === null) {
      return;
    }
    this.nicknameForm.hide();
    this.host.setNickname(nickname);
    this.posting.post(nickname, this.run.game.currentScore);
  }

  private share(): void {
    if (this.run !== null) {
      this.host.share(this.run.game.currentScore, this.run.seed);
    }
  }
}
