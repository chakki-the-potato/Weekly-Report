import { currentLocale, t } from '../i18n/i18n';
import type { PhotoLibrary } from '../settings/photo-library';
import type { PhotoCropper } from './photo-cropper';
import type { PoolPicker } from './pool-picker';
import { fruitOf } from '../render/fruit-skins';
import { MAX_PLAYER_PHOTOS, type PlayerInfo, type RoomView, type Seat } from '../versus/protocol';
import { roomUrl } from '../versus/room-link';
import { sharedPhotoPool } from '../versus/shared-photos';
import { requireElement } from './dom';
import { VersusPhotoPicker } from './versus-photo-picker';

const PROFILE_DEBOUNCE_MS = 300;
const DEFAULT_SWATCH_LEVELS: readonly number[] = [1, 2, 3];
const SHARE_CANCELLED = 'AbortError';
const ME_ROW_ATTRIBUTE = 'data-me';

export interface VersusLobbyHost {
  readonly library: PhotoLibrary;
  readonly cropper: PhotoCropper;
  readonly poolPicker: PoolPicker;
  libraryReady(): Promise<void>;
  sendProfile(name: string, photos: readonly string[]): void;
  sendReady(ready: boolean): void;
  leave(): void;
}

export function friendDisplayName(name: string): string {
  return name === '' ? t('versusFriend') : name;
}

export class VersusLobby {
  private readonly invite: HTMLDivElement = requireElement('versus-invite', HTMLDivElement);
  private readonly codeText: HTMLParagraphElement = requireElement('versus-code', HTMLParagraphElement);
  private readonly copyStatus: HTMLParagraphElement = requireElement('versus-copy-status', HTMLParagraphElement);
  private readonly shareButton: HTMLButtonElement = requireElement('versus-share', HTMLButtonElement);
  private readonly nameInput: HTMLInputElement = requireElement('versus-name', HTMLInputElement);
  private readonly shared: HTMLParagraphElement = requireElement('versus-shared', HTMLParagraphElement);
  private readonly players: HTMLDivElement = requireElement('versus-players', HTMLDivElement);
  private readonly wait: HTMLParagraphElement = requireElement('versus-wait', HTMLParagraphElement);
  private readonly readyButton: HTMLButtonElement = requireElement('versus-ready', HTMLButtonElement);
  private readonly picker: VersusPhotoPicker;
  private code = '';
  private seat: Seat = 0;
  private room: RoomView | null = null;
  private profileTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly host: VersusLobbyHost) {
    this.picker = new VersusPhotoPicker({
      library: host.library,
      cropper: host.cropper,
      poolPicker: host.poolPicker,
      libraryReady: () => host.libraryReady(),
      changed: () => this.scheduleProfile(),
    });
    this.nameInput.addEventListener('input', () => {
      this.renderMyName();
      this.scheduleProfile();
    });
    this.readyButton.addEventListener('click', () => host.sendReady(!this.isReady()));
    requireElement('versus-copy-link', HTMLButtonElement).addEventListener('click', () => {
      void this.copyLink();
    });
    this.shareButton.addEventListener('click', () => {
      void this.share();
    });
    requireElement('versus-lobby-leave', HTMLButtonElement).addEventListener('click', () => host.leave());
  }

  enter(code: string, seat: Seat, room: RoomView, defaultName: string): void {
    this.code = code;
    this.seat = seat;
    this.codeText.textContent = code;
    this.copyStatus.textContent = '';
    this.shareButton.hidden = typeof navigator.share !== 'function';
    this.nameInput.value = defaultName;
    this.picker.reset();
    this.update(room);
    this.sendProfileNow();
  }

  update(room: RoomView): void {
    this.room = room;
    const friend = this.friend();
    this.invite.hidden = friend !== null;
    this.wait.hidden = friend !== null;
    this.readyButton.textContent = this.isReady() ? t('versusCancelReady') : t('versusReady');
    this.renderPlayers();
  }

  name(): string {
    return this.nameInput.value.trim();
  }

  showError(message: string): void {
    this.picker.showError(message);
  }

  clearError(): void {
    this.picker.clearError();
  }

  stop(): void {
    if (this.profileTimer !== null) {
      clearTimeout(this.profileTimer);
      this.profileTimer = null;
    }
  }

  private me(): PlayerInfo | null {
    return this.room?.players.find((player: PlayerInfo) => player.seat === this.seat) ?? null;
  }

  private friend(): PlayerInfo | null {
    return this.room?.players.find((player: PlayerInfo) => player.seat !== this.seat) ?? null;
  }

  private isReady(): boolean {
    return this.me()?.ready ?? false;
  }

  private myLabel(): string {
    const name = this.name();
    return t('versusMeName', { name: name === '' ? t('versusMe') : name });
  }

  private renderPlayers(): void {
    const me = this.me();
    const friend = this.friend();
    const myPhotos = this.picker.shrunkPicks();
    const pool = sharedPhotoPool(
      [me, friend]
        .filter((player: PlayerInfo | null): player is PlayerInfo => player !== null)
        .map((player: PlayerInfo) => (player.seat === this.seat ? { ...player, photos: myPhotos } : player)),
    );
    this.shared.textContent = t('versusShared', { count: pool.length, max: MAX_PLAYER_PHOTOS * 2 });
    const rows: HTMLDivElement[] = [this.row(this.myLabel(), myPhotos, me?.ready ?? false, true)];
    if (friend !== null) {
      rows.push(this.row(friendDisplayName(friend.name), friend.photos, friend.ready, false));
    }
    this.players.replaceChildren(...rows);
  }

  private renderMyName(): void {
    const label = this.players.querySelector(`[${ME_ROW_ATTRIBUTE}] .player__name`);
    if (label !== null) {
      label.textContent = this.myLabel();
    }
  }

  private row(name: string, photos: readonly string[], ready: boolean, isMe: boolean): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'player';
    if (isMe) {
      row.setAttribute(ME_ROW_ATTRIBUTE, '');
    }
    const nameText = document.createElement('span');
    nameText.className = 'player__name';
    nameText.textContent = name;
    const readyText = document.createElement('span');
    readyText.className = 'player__ready';
    readyText.classList.toggle('player__ready--wait', !ready);
    readyText.textContent = ready ? t('versusStateReady') : t('versusStateNotReady');
    row.append(nameText, this.thumbs(photos), readyText);
    return row;
  }

  private thumbs(photos: readonly string[]): HTMLSpanElement {
    const thumbs = document.createElement('span');
    thumbs.className = 'thumbs';
    if (photos.length > 0) {
      thumbs.append(
        ...photos.map((photo: string) => {
          const image = document.createElement('img');
          image.src = photo;
          image.alt = '';
          return image;
        }),
      );
      return thumbs;
    }
    for (const level of DEFAULT_SWATCH_LEVELS) {
      const swatch = document.createElement('span');
      const skin = fruitOf(level);
      swatch.className = 'thumbs__fruit';
      swatch.style.setProperty('--fruit-body', skin.body);
      swatch.style.setProperty('--fruit-outline', skin.outline);
      thumbs.append(swatch);
    }
    const label = document.createElement('em');
    label.className = 'thumbs__default';
    label.textContent = t('versusDefaultPhotos');
    thumbs.append(label);
    return thumbs;
  }

  private scheduleProfile(): void {
    if (this.room !== null) {
      this.renderPlayers();
    }
    if (this.profileTimer !== null) {
      clearTimeout(this.profileTimer);
    }
    this.profileTimer = setTimeout(() => this.sendProfileNow(), PROFILE_DEBOUNCE_MS);
  }

  private sendProfileNow(): void {
    this.stop();
    this.host.sendProfile(this.name(), this.picker.shrunkPicks());
  }

  private inviteUrl(): string {
    return roomUrl(window.location.origin, this.code, currentLocale());
  }

  private async copyLink(): Promise<void> {
    const link = this.inviteUrl();
    try {
      await navigator.clipboard.writeText(link);
      this.copyStatus.textContent = t('versusLinkCopied');
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }
      console.error('versus.copy_failed', { link, reason: error.name, detail: error.message });
      this.copyStatus.textContent = t('shareCopyFailed');
    }
  }

  private async share(): Promise<void> {
    const url = this.inviteUrl();
    try {
      await navigator.share({ title: t('versusTitle'), text: t('versusShareText', { code: this.code }), url });
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }
      if (error.name !== SHARE_CANCELLED) {
        console.error('versus.share_failed', { url, reason: error.name, detail: error.message });
        this.copyStatus.textContent = t('shareSheetFailed');
      }
    }
  }
}
