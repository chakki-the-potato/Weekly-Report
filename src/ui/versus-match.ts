import { BOARD } from '../game/board';
import { attackChanceAt } from '../game/attack-rate';
import { Game, type GameSync, type MergeEvent } from '../game/game';
import { formatNumber, t } from '../i18n/i18n';
import { attachPointerControls } from '../input/pointer-controller';
import { MergeEffects } from '../render/merge-effects';
import { Renderer } from '../render/renderer';
import { InputRecorder } from '../versus/input-recorder';
import { clearMatch, saveMatch } from '../versus/local-save';
import { PlayStream } from '../versus/play-stream';
import type { PlayMessage, Seat } from '../versus/protocol';
import { RivalReplica, type ReplayPlay } from '../versus/rival-replica';
import { SeededRandom, seatSeed } from '../versus/seeded-random';
import { requireElement } from './dom';

const MILLISECONDS = 1000;
const SAVE_INTERVAL_MS = 1000;
const TOAST_MS = 1400;
const MIN_ATTACK_LEVEL = 1;
const MAX_ATTACK_LEVEL = 5;
const TOAST_ON_CLASS = 'is-on';
const DIM_CLASS = 'is-dim';
const AWAY_DOT_CLASS = 'side__dot--away';

export interface VersusMatchHost {
  sendPlay(play: PlayMessage): boolean;
  sendAttack(level: number): void;
  lost(): void;
}

export interface RivalStatus {
  readonly name: string;
  readonly state: string;
  readonly label: string | null;
  readonly inactive: boolean;
}

export class VersusMatch {
  private readonly myCanvas: HTMLCanvasElement = requireElement('versus-my-canvas', HTMLCanvasElement);
  private readonly rivalCanvas: HTMLCanvasElement = requireElement('versus-rival-canvas', HTMLCanvasElement);
  private readonly scoreOutput: HTMLOutputElement = requireElement('versus-score', HTMLOutputElement);
  private readonly sentOutput: HTMLSpanElement = requireElement('versus-sent', HTMLSpanElement);
  private readonly myToast: HTMLDivElement = requireElement('versus-my-toast', HTMLDivElement);
  private readonly rivalToast: HTMLDivElement = requireElement('versus-rival-toast', HTMLDivElement);
  private readonly rivalName: HTMLSpanElement = requireElement('versus-rival-name', HTMLSpanElement);
  private readonly rivalState: HTMLSpanElement = requireElement('versus-rival-state', HTMLSpanElement);
  private readonly rivalDot: HTMLSpanElement = requireElement('versus-rival-dot', HTMLSpanElement);
  private readonly rivalLabel: HTMLDivElement = requireElement('versus-rival-label', HTMLDivElement);
  private readonly myRenderer: Renderer = new Renderer(this.myCanvas, BOARD);
  private readonly rivalRenderer: Renderer = new Renderer(this.rivalCanvas, BOARD);
  private readonly effects: MergeEffects = new MergeEffects();
  private readonly rivalEffects: MergeEffects = new MergeEffects();
  private readonly stream: PlayStream;
  private readonly replica: RivalReplica = new RivalReplica(BOARD, 0, {
    merged: (event: MergeEvent) => this.rivalEffects.add(event.x, event.y, event.radius, event.points),
  });
  private random: SeededRandom = new SeededRandom(0);
  private game: Game | null = null;
  private recorder: InputRecorder | null = null;
  private code = '';
  private matchSeed: number | null = null;
  private finished = false;
  private saveable = false;
  private score = 0;
  private sent = 0;
  private rivalFrameId: number | null = null;
  private rivalTime = 0;
  private images: readonly HTMLImageElement[] = [];
  private assignment: Map<number, number> = new Map<number, number>();
  private detachPointer: (() => void) | null = null;
  private frameId: number | null = null;
  private saveTimer: ReturnType<typeof setInterval> | null = null;
  private lastTime = 0;

  constructor(private readonly host: VersusMatchHost) {
    this.stream = new PlayStream(
      {
        stepCount: () => this.game?.stepCount ?? 0,
        takeEvents: () => this.recorder?.take() ?? [],
        sync: () => this.currentSync(),
      },
      (play: PlayMessage) => host.sendPlay(play),
    );
    window.addEventListener('pagehide', () => this.save());
  }

  get seed(): number | null {
    return this.game === null ? null : this.matchSeed;
  }

  get isFinished(): boolean {
    return this.finished;
  }

  get currentScore(): number {
    return this.score;
  }

  prepare(code: string, seed: number, seat: Seat, restore: GameSync | null, rivalFresh: boolean): void {
    this.dispose();
    this.code = code;
    this.matchSeed = seed;
    this.finished = false;
    this.saveable = true;
    this.sent = 0;
    this.sentOutput.textContent = formatNumber(0);
    this.effects.clear();
    this.rivalEffects.clear();
    this.random = new SeededRandom(restore?.rngState ?? seatSeed(seed, seat));
    const random = this.random;
    const game = new Game(
      BOARD,
      () => random.next(),
      {
        scoreChanged: (score: number) => this.showScore(score),
        finished: () => this.finish(),
        merged: (event: MergeEvent) => this.effects.add(event.x, event.y, event.radius, event.points),
        attacked: (level: number) => this.attack(level),
      },
      restore === null ? { attackChance: attackChanceAt } : { attackChance: attackChanceAt, sync: restore },
    );
    this.game = game;
    this.recorder = new InputRecorder(game);
    if (game.grabbedId !== null) {
      this.recorder.releaseGrab();
    }
    this.finished = game.finished;
    this.replica.reset(seatSeed(seed, seat === 0 ? 1 : 0), rivalFresh);
    this.showScore(restore?.score ?? 0);
    this.drawMine();
    this.drawRival();
  }

  setImages(images: readonly HTMLImageElement[], assignment: Map<number, number>): void {
    this.images = images;
    this.assignment = assignment;
    this.drawMine();
    this.drawRival();
  }

  run(): void {
    const recorder = this.recorder;
    if (recorder === null || this.finished || this.frameId !== null) {
      return;
    }
    this.detachPointer = attachPointerControls(this.myCanvas, BOARD, recorder);
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
    this.saveTimer = setInterval(() => this.save(), SAVE_INTERVAL_MS);
    this.stream.start();
    this.startRival();
  }

  freeze(): void {
    this.stopLoop();
    this.save();
    this.drawMine();
  }

  end(): void {
    this.stopLoop();
    this.saveable = false;
    clearMatch();
    this.drawMine();
  }

  dispose(): void {
    this.stream.reset();
    this.stopLoop();
    this.stopRival();
    this.game = null;
    this.recorder = null;
    this.matchSeed = null;
  }

  receiveAttack(level: number): void {
    if (this.recorder === null) {
      return;
    }
    this.recorder.dropJunk(level, Math.random() * BOARD.width);
    this.flash(this.myToast, t('versusAttackReceived'));
    if (this.frameId === null) {
      this.drawMine();
    }
  }

  receivePlay(play: ReplayPlay): void {
    if (this.game === null) {
      return;
    }
    this.replica.receive(play);
    this.startRival();
  }

  showRival(status: RivalStatus): void {
    this.rivalName.textContent = status.name;
    this.rivalState.textContent = status.state;
    this.rivalDot.classList.toggle(AWAY_DOT_CLASS, status.inactive);
    this.rivalCanvas.parentElement?.classList.toggle(DIM_CLASS, status.label !== null);
    this.rivalLabel.hidden = status.label === null;
    this.rivalLabel.textContent = status.label ?? '';
  }

  private stopLoop(): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
    if (this.detachPointer !== null) {
      this.detachPointer();
      this.detachPointer = null;
      if (!this.finished) {
        this.recorder?.releaseGrab();
      }
    }
    if (this.saveTimer !== null) {
      clearInterval(this.saveTimer);
      this.saveTimer = null;
    }
    this.stream.stop();
  }

  private startRival(): void {
    if (this.rivalFrameId === null) {
      this.rivalTime = performance.now();
      this.rivalFrameId = requestAnimationFrame(this.rivalTick);
    }
  }

  private stopRival(): void {
    if (this.rivalFrameId !== null) {
      cancelAnimationFrame(this.rivalFrameId);
      this.rivalFrameId = null;
    }
  }

  private currentSync(): GameSync {
    if (this.game === null) {
      throw new Error('versus.sync_without_game: a play sync was requested before the match was prepared.');
    }
    return this.game.sync(this.random.state);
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
    this.drawMine();
    this.frameId = this.finished ? null : requestAnimationFrame(this.tick);
  };

  private readonly imageOf = (level: number): HTMLImageElement | null => {
    const index = this.assignment.get(level);
    return index === undefined ? null : (this.images[index] ?? null);
  };

  private drawMine(): void {
    if (this.game === null) {
      return;
    }
    this.myRenderer.draw({
      blobs: this.game.blobs,
      imageOf: this.imageOf,
      grabbedId: this.game.grabbedId,
      effects: this.effects,
    });
  }

  private readonly rivalTick = (time: number): void => {
    const elapsedMs = time - this.rivalTime;
    this.rivalTime = time;
    this.replica.frame(elapsedMs);
    this.rivalEffects.update(elapsedMs / MILLISECONDS);
    this.drawRival();
    const keepGoing = this.frameId !== null || !this.replica.isIdle;
    this.rivalFrameId = keepGoing ? requestAnimationFrame(this.rivalTick) : null;
  };

  private drawRival(): void {
    this.rivalRenderer.draw({
      blobs: this.replica.blobs,
      imageOf: this.imageOf,
      grabbedId: this.replica.grabbedId,
      effects: this.rivalEffects,
    });
  }

  private save(): void {
    if (this.game === null || this.matchSeed === null || this.finished || !this.saveable) {
      return;
    }
    saveMatch(this.code, this.matchSeed, this.currentSync());
  }

  private showScore(score: number): void {
    this.score = score;
    this.scoreOutput.textContent = formatNumber(score);
  }

  private attack(level: number): void {
    const clamped = Math.min(Math.max(Math.round(level), MIN_ATTACK_LEVEL), MAX_ATTACK_LEVEL);
    this.host.sendAttack(clamped);
    this.sent += 1;
    this.sentOutput.textContent = formatNumber(this.sent);
    this.flash(this.rivalToast, t('versusAttackSent'));
  }

  private finish(): void {
    this.finished = true;
    this.end();
    this.host.lost();
  }

  private flash(toast: HTMLDivElement, text: string): void {
    toast.textContent = text;
    toast.classList.add(TOAST_ON_CLASS);
    window.setTimeout(() => toast.classList.remove(TOAST_ON_CLASS), TOAST_MS);
  }
}
