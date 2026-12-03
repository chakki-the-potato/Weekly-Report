import type { GameSync } from '../game/game';
import { t } from '../i18n/i18n';
import { loadImages } from '../settings/image-files';
import type { PhotoLibrary } from '../settings/photo-library';
import type { PhotoCropper } from './photo-cropper';
import type { PoolPicker } from './pool-picker';
import { RoomCreateError, VersusConnection, createRoom, type ConnectionState } from '../versus/connection';
import { clearMatch, loadMatch } from '../versus/local-save';
import { forgetRoom, playerId, rememberRoom, rememberedRoom, takeRoomFromUrl } from '../versus/player-identity';
import {
  COUNTDOWN_MS,
  isRoomCode,
  type ClientMessage,
  type PlayMessage,
  type PlayerInfo,
  type RoomError,
  type RoomPhase,
  type RoomView,
  type Seat,
  type ServerMessage,
} from '../versus/protocol';
import { sharedAssignment, sharedPhotoPool } from '../versus/shared-photos';
import { requireElement } from './dom';
import { VersusCountdown } from './versus-countdown';
import { VersusHome } from './versus-home';
import { VersusLobby, friendDisplayName } from './versus-lobby';
import { VersusMatch, type RivalStatus } from './versus-match';
import { VersusPause } from './versus-pause';
import { VersusResult, type MatchOutcome } from './versus-result';

export type AwayReason = 'cover' | 'hidden';

export interface VersusScreenHost {
  readonly library: PhotoLibrary;
  readonly cropper: PhotoCropper;
  readonly poolPicker: PoolPicker;
  libraryReady(): Promise<void>;
  playerName(): string;
  show(): void;
  exit(): void;
}

type VersusView = 'home' | 'lobby' | 'match';

export class VersusScreen {
  private readonly panels: Record<VersusView, HTMLElement> = {
    home: requireElement('versus-home', HTMLElement),
    lobby: requireElement('versus-lobby', HTMLElement),
    match: requireElement('versus-match', HTMLDivElement),
  };
  private readonly home: VersusHome;
  private readonly lobby: VersusLobby;
  private readonly match: VersusMatch;
  private readonly countdown: VersusCountdown = new VersusCountdown();
  private readonly pause: VersusPause;
  private readonly result: VersusResult;
  private connection: VersusConnection | null = null;
  private code = '';
  private seat: Seat = 0;
  private room: RoomView | null = null;
  private phase: RoomPhase | null = null;
  private view: VersusView = 'home';
  private readonly awayReasons: Set<AwayReason> = new Set<AwayReason>();
  private awaySent = false;
  private imageToken = 0;

  constructor(private readonly host: VersusScreenHost) {
    this.home = new VersusHome({
      create: () => {
        void this.create();
      },
      join: (code: string) => this.join(code),
      back: () => this.exit(),
    });
    this.lobby = new VersusLobby({
      library: host.library,
      cropper: host.cropper,
      poolPicker: host.poolPicker,
      libraryReady: () => host.libraryReady(),
      sendProfile: (name: string, photos: readonly string[]) => this.send({ type: 'profile', name, photos }),
      sendReady: (ready: boolean) => this.send({ type: 'ready', ready }),
      leave: () => this.leave(),
    });
    this.match = new VersusMatch({
      sendPlay: (play: PlayMessage) => this.send(play),
      sendAttack: (level: number) => this.send({ type: 'attack', level }),
      lost: () => this.send({ type: 'lost' }),
    });
    this.pause = new VersusPause(() => this.leave());
    this.result = new VersusResult({
      rematch: () => this.send({ type: 'rematch' }),
      leave: () => this.leave(),
    });
    requireElement('versus-match-leave', HTMLButtonElement).addEventListener('click', () => this.leave());
  }

  openHome(): void {
    this.disconnect();
    this.showView('home');
    this.home.reset(null);
  }

  restore(): void {
    const code = takeRoomFromUrl() ?? rememberedRoom();
    if (code === null) {
      return;
    }
    this.host.show();
    if (!isRoomCode(code)) {
      this.goHome(t('versusRoomNotFound'));
      return;
    }
    this.join(code);
  }

  away(reason: AwayReason): void {
    this.awayReasons.add(reason);
    this.syncAway();
  }

  back(reason: AwayReason): void {
    this.awayReasons.delete(reason);
    this.syncAway();
  }

  private get isMatchActive(): boolean {
    return this.connection !== null && (this.phase === 'playing' || this.phase === 'paused');
  }

  private syncAway(): void {
    const wantsAway = this.awayReasons.size > 0;
    if (wantsAway && this.view === 'match' && this.isMatchActive) {
      this.countdown.cancel();
      this.match.freeze();
    }
    if (!wantsAway && this.awaySent) {
      if (this.send({ type: 'back' })) {
        this.awaySent = false;
      }
      return;
    }
    if (wantsAway && !this.awaySent && this.isMatchActive) {
      this.awaySent = this.send({ type: 'away' });
    }
  }

  private async create(): Promise<void> {
    this.home.clearError();
    this.home.setBusy(true);
    try {
      const code = await createRoom();
      this.join(code);
    } catch (error) {
      if (!(error instanceof RoomCreateError)) {
        throw error;
      }
      console.error('versus.create_room_failed', { status: error.status, detail: error.message });
      this.home.reset(t('versusCreateFailed'));
    }
  }

  private join(code: string): void {
    this.disconnect();
    this.code = code;
    rememberRoom(code);
    this.showView('home');
    this.home.clearError();
    this.home.setBusy(true);
    this.connection = new VersusConnection(code, playerId(), () => this.helloName(), {
      message: (message: ServerMessage) => this.receive(message),
      state: (state: ConnectionState) => this.connectionChanged(state),
    });
  }

  private helloName(): string {
    return this.view === 'lobby' ? this.lobby.name() : this.host.playerName();
  }

  private send(message: ClientMessage): boolean {
    return this.connection?.send(message) ?? false;
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case 'welcome':
        this.seat = message.seat;
        this.applyWelcome(message.room);
        break;
      case 'room':
        this.applyRoom(message.room);
        break;
      case 'start':
        this.startMatch(message.seed, message.countdownMs);
        break;
      case 'paused':
        this.phase = 'paused';
        this.countdown.cancel();
        this.match.freeze();
        if (message.seat !== this.seat) {
          this.pause.show(message.reason, this.friendName());
        }
        break;
      case 'resume':
        this.phase = 'playing';
        this.pause.hide();
        this.beginCountdown(t('versusResumeTitle'), message.countdownMs);
        break;
      case 'play':
        this.match.receivePlay(message);
        break;
      case 'attack':
        this.match.receiveAttack(message.level);
        break;
      case 'over':
        this.finishMatch(message.winner);
        break;
      case 'error':
        this.handleError(message.error);
        break;
    }
  }

  private applyWelcome(room: RoomView): void {
    const previousView = this.view;
    this.room = room;
    this.phase = room.phase;
    this.pause.setOffline(false);
    this.home.setBusy(false);
    switch (room.phase) {
      case 'lobby':
        if (previousView === 'lobby') {
          this.lobby.clearError();
          this.lobby.update(room);
        } else {
          this.showView('lobby');
          this.lobby.enter(this.code, this.seat, room, this.host.playerName());
        }
        break;
      case 'playing':
      case 'paused':
        this.resumeMatch(room);
        break;
      case 'over':
        if (this.match.seed !== room.seed) {
          this.prepareMatch(room.seed, null, false);
        }
        this.showView('match');
        this.finishMatch(room.winner);
        break;
      case 'closed':
        this.goHome(t('versusRoomNotFound'));
        return;
    }
    this.awaySent = this.me()?.away ?? false;
    this.syncAway();
    this.showRival();
  }

  private applyRoom(room: RoomView): void {
    this.room = room;
    this.phase = room.phase;
    if (room.phase === 'lobby' && this.view === 'lobby') {
      this.lobby.update(room);
    }
    if (room.phase === 'paused') {
      this.syncPause();
    }
    if (room.phase === 'over') {
      const friend = this.friend();
      this.result.showFriendRematch(friend !== null && friend.rematch ? this.friendName() : null);
    }
    if (room.phase === 'closed') {
      forgetRoom();
      clearMatch();
      if (!this.result.isShown) {
        this.finishMatch(null);
      }
      this.result.closeRoom();
    }
    this.showRival();
  }

  private startMatch(seed: number, countdownMs: number): void {
    this.phase = 'playing';
    this.lobby.stop();
    this.result.hide();
    this.pause.hide();
    clearMatch();
    this.prepareMatch(seed, null, true);
    this.showView('match');
    this.showRival();
    this.beginCountdown(t('versusCountdownTitle'), countdownMs);
    this.syncAway();
  }

  private resumeMatch(room: RoomView): void {
    this.showView('match');
    this.result.hide();
    if (this.match.seed !== room.seed) {
      this.prepareMatch(room.seed, loadMatch(this.code, room.seed), false);
    }
    if (this.match.isFinished) {
      this.send({ type: 'lost' });
    }
    if (room.phase === 'playing') {
      this.pause.hide();
      this.beginCountdown(t('versusResumeTitle'), COUNTDOWN_MS);
      return;
    }
    this.countdown.cancel();
    this.match.freeze();
    this.syncPause();
  }

  private prepareMatch(seed: number, restore: GameSync | null, rivalFresh: boolean): void {
    this.match.prepare(this.code, seed, this.seat, restore, rivalFresh);
    const pool = sharedPhotoPool(this.room?.players ?? []);
    const assignment = sharedAssignment(pool.length, seed);
    this.imageToken += 1;
    const token = this.imageToken;
    this.match.setImages([], assignment);
    loadImages(pool)
      .then((images: HTMLImageElement[]) => {
        if (token === this.imageToken) {
          this.match.setImages(images, assignment);
        }
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException)) {
          throw error;
        }
        console.warn('versus.photos_unreadable', { code: this.code, seed, count: pool.length, reason: error.name });
      });
  }

  private beginCountdown(title: string, durationMs: number): void {
    this.countdown.cancel();
    if (this.awayReasons.size > 0) {
      return;
    }
    this.countdown.start(title, durationMs, () => {
      if (this.phase === 'playing' && this.awayReasons.size === 0 && this.connection?.isOnline === true) {
        this.match.run();
      }
    });
  }

  private finishMatch(winner: Seat | null): void {
    this.phase = this.phase === 'closed' ? 'closed' : 'over';
    this.countdown.cancel();
    this.pause.hide();
    this.match.end();
    this.showView('match');
    this.result.show(this.outcomeOf(winner), this.match.currentScore, this.friendName());
    this.showRival();
  }

  private outcomeOf(winner: Seat | null): MatchOutcome {
    if (winner === null) {
      return 'draw';
    }
    return winner === this.seat ? 'won' : 'lost';
  }

  private syncPause(): void {
    const friend = this.friend();
    if (friend === null) {
      this.pause.hide();
    } else if (!friend.connected) {
      this.pause.show('offline', this.friendName());
    } else if (friend.away) {
      this.pause.show('away', this.friendName());
    } else {
      this.pause.hide();
    }
  }

  private showRival(): void {
    if (this.view !== 'match') {
      return;
    }
    this.match.showRival(this.rivalStatus());
  }

  private rivalStatus(): RivalStatus {
    const friend = this.friend();
    const name = this.friendName();
    if (friend === null || !friend.connected) {
      const offline = t('versusRivalOffline');
      return { name, state: offline, label: offline, inactive: true };
    }
    if (friend.away) {
      const away = t('versusRivalAway');
      return { name, state: away, label: away, inactive: true };
    }
    if (this.phase === 'over' || this.phase === 'closed') {
      return { name, state: t('versusRivalDone'), label: null, inactive: true };
    }
    return { name, state: t('versusRivalPlaying'), label: null, inactive: false };
  }

  private handleError(error: RoomError): void {
    switch (error) {
      case 'bad-message':
        console.warn('versus.bad_message', { code: this.code, seat: this.seat, phase: this.phase, view: this.view });
        break;
      case 'not-found':
      case 'closed':
        this.goHome(t('versusRoomNotFound'));
        break;
      case 'full':
        this.goHome(t('versusRoomFull'));
        break;
    }
  }

  private connectionChanged(state: ConnectionState): void {
    switch (state) {
      case 'online':
        this.pause.setOffline(false);
        break;
      case 'offline':
        if (this.view === 'match' && this.isMatchActive) {
          this.countdown.cancel();
          this.match.freeze();
          this.pause.setOffline(true);
        } else if (this.view === 'lobby') {
          this.lobby.showError(t('versusOffline'));
        }
        break;
      case 'ended':
        this.connection = null;
        this.pause.setOffline(false);
        if (this.phase !== 'closed' && this.phase !== 'over') {
          this.goHome(null);
        }
        break;
    }
  }

  private me(): PlayerInfo | null {
    return this.room?.players.find((player: PlayerInfo) => player.seat === this.seat) ?? null;
  }

  private friend(): PlayerInfo | null {
    return this.room?.players.find((player: PlayerInfo) => player.seat !== this.seat) ?? null;
  }

  private friendName(): string {
    return friendDisplayName(this.friend()?.name ?? '');
  }

  private showView(view: VersusView): void {
    this.view = view;
    for (const [key, panel] of Object.entries(this.panels)) {
      panel.hidden = key !== view;
    }
  }

  private goHome(error: string | null): void {
    this.disconnect();
    forgetRoom();
    clearMatch();
    this.showView('home');
    this.home.reset(error);
  }

  private leave(): void {
    this.connection?.leave();
    this.connection = null;
    forgetRoom();
    clearMatch();
    this.disconnect();
    this.host.exit();
  }

  private exit(): void {
    this.disconnect();
    this.host.exit();
  }

  private disconnect(): void {
    this.connection?.close();
    this.connection = null;
    this.lobby.stop();
    this.countdown.cancel();
    this.pause.hide();
    this.pause.setOffline(false);
    this.result.hide();
    this.match.dispose();
    this.room = null;
    this.phase = null;
    this.awaySent = false;
  }
}
