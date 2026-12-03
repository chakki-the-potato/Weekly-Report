import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { ImageFileError, type ImageFileProblem } from '../settings/image-files';
import type { PhotoEntry } from '../settings/photo-entry';
import type { PhotoLibrary } from '../settings/photo-library';
import { PhotoStorageError, type PhotoSet } from '../settings/photo-set-store';
import { MAX_PLAYER_PHOTOS } from '../versus/protocol';
import { ProfilePhotoError, shrinkProfilePhoto } from '../versus/profile-photo';
import { requireElement } from './dom';
import type { PhotoCropper } from './photo-cropper';
import { createPhotoFromFile } from './photo-editing';
import { createPhotoSlot } from './photo-slot';
import type { PoolPicker } from './pool-picker';
import { attachSetScroller } from './set-scroller';

const ACTIVE_CHIP_CLASS = 'is-active';
const PICKED_CLASS = 'is-picked';
const PICK_ID_PREFIX = 'versus-pick-';
const PICK_MARK = '✓';
const IMAGE_PROBLEM_KEYS: Readonly<Record<ImageFileProblem, MessageKey>> = {
  notImage: 'imageNotImage',
  unreadable: 'imageUnreadable',
};

export interface VersusPhotoPickerHost {
  readonly library: PhotoLibrary;
  readonly cropper: PhotoCropper;
  readonly poolPicker: PoolPicker;
  libraryReady(): Promise<void>;
  changed(): void;
}

interface PickedPhoto {
  readonly image: string;
  readonly shrunk: string;
}

export class VersusPhotoPicker {
  private readonly chips: HTMLDivElement = requireElement('versus-sets', HTMLDivElement);
  private readonly list: HTMLUListElement = requireElement('versus-picks', HTMLUListElement);
  private readonly count: HTMLParagraphElement = requireElement('versus-pick-count', HTMLParagraphElement);
  private readonly errorText: HTMLParagraphElement = requireElement('versus-lobby-error', HTMLParagraphElement);
  private readonly photoFile: HTMLInputElement = requireElement('versus-photo-file', HTMLInputElement);
  private readonly cameraFile: HTMLInputElement = requireElement('versus-photo-camera', HTMLInputElement);
  private browsingId: string | null = null;
  private picks: readonly PickedPhoto[] = [];
  private readonly pending: Set<string> = new Set<string>();

  private readonly library: PhotoLibrary;

  constructor(private readonly host: VersusPhotoPickerHost) {
    this.library = host.library;
    attachSetScroller(requireElement('versus-sets-scroller', HTMLDivElement));
    for (const input of [this.photoFile, this.cameraFile]) {
      input.addEventListener('change', () => {
        void this.run(() => this.addPhotos(input));
      });
    }
  }

  reset(): void {
    this.picks = [];
    this.pending.clear();
    this.browsingId = null;
    this.clearError();
    this.render();
    void this.host.libraryReady().then(() => this.render());
  }

  shrunkPicks(): string[] {
    return this.picks.map((pick: PickedPhoto) => pick.shrunk);
  }

  showError(message: string): void {
    this.errorText.textContent = message;
    this.errorText.hidden = false;
  }

  clearError(): void {
    this.errorText.textContent = '';
    this.errorText.hidden = true;
  }

  private browsing(): PhotoSet | null {
    const sets = this.library.sets();
    return sets.find((set: PhotoSet) => set.id === this.browsingId) ?? this.library.active() ?? sets[0] ?? null;
  }

  private render(): void {
    const shown = this.browsing();
    this.browsingId = shown?.id ?? null;
    this.count.textContent = t('versusPickCount', { count: this.picks.length, max: MAX_PLAYER_PHOTOS });
    this.chips.replaceChildren(...this.library.sets().map((set: PhotoSet) => this.chip(set, set.id === shown?.id)));
    if (shown === null) {
      this.list.replaceChildren();
      return;
    }
    const items = shown.photos.map((photo: PhotoEntry, index: number) => this.item(shown.name, photo, index));
    if (shown.photos.length < this.library.maxPhotos(shown.id)) {
      items.push(this.slot(shown));
    }
    this.list.replaceChildren(...items);
  }

  private slot(set: PhotoSet): HTMLLIElement {
    if (this.library.isPool(set.id)) {
      return createPhotoSlot(t('photoSlotUploadAria'), () => this.photoFile.click());
    }
    return createPhotoSlot(t('photoSlotPoolAria'), () => {
      void this.run(() => this.addFromPool(set.id));
    });
  }

  private photosOf(id: string): readonly PhotoEntry[] {
    return this.library.sets().find((set: PhotoSet) => set.id === id)?.photos ?? [];
  }

  private async addFromPool(id: string): Promise<void> {
    const current = this.photosOf(id);
    const room = this.library.maxPhotos(id) - current.length;
    const chosen = await this.host.poolPicker.choose(this.library.pool().photos, current, room);
    if (chosen.length > 0) {
      await this.library.update(id, { photos: [...this.photosOf(id), ...chosen] });
      this.render();
    }
  }

  private chip(set: PhotoSet, isActive: boolean): HTMLButtonElement {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'sets__chip';
    chip.classList.toggle(ACTIVE_CHIP_CLASS, isActive);
    chip.setAttribute('role', 'tab');
    chip.setAttribute('aria-selected', String(isActive));
    chip.append(set.name);
    const picked = set.photos.filter((photo: PhotoEntry) => this.isPicked(photo.image)).length;
    if (picked > 0) {
      const badge = document.createElement('span');
      badge.textContent = String(picked);
      chip.append(' ', badge);
    }
    chip.addEventListener('click', () => {
      this.browsingId = set.id;
      this.render();
    });
    return chip;
  }

  private item(setName: string, photo: PhotoEntry, index: number): HTMLLIElement {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const picked = this.isPicked(photo.image);
    button.type = 'button';
    button.id = `${PICK_ID_PREFIX}${index}`;
    button.className = 'pick';
    button.classList.toggle(PICKED_CLASS, picked);
    button.setAttribute('aria-pressed', String(picked));
    button.setAttribute('aria-label', t('versusPickAria', { set: setName, index: index + 1 }));
    button.disabled = !picked && this.picks.length >= MAX_PLAYER_PHOTOS;
    const image = document.createElement('img');
    image.src = photo.image;
    image.alt = '';
    const mark = document.createElement('span');
    mark.className = 'pick__mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = PICK_MARK;
    button.append(image, mark);
    button.addEventListener('click', () => {
      void this.run(() => this.toggle(photo.image));
    });
    item.append(button);
    return item;
  }

  private isPicked(image: string): boolean {
    return this.picks.some((pick: PickedPhoto) => pick.image === image);
  }

  private async toggle(image: string): Promise<void> {
    if (this.isPicked(image)) {
      this.picks = this.picks.filter((pick: PickedPhoto) => pick.image !== image);
      this.render();
      this.host.changed();
      return;
    }
    await this.pick(image);
  }

  private async pick(image: string): Promise<void> {
    if (this.pending.has(image) || this.picks.length >= MAX_PLAYER_PHOTOS) {
      return;
    }
    this.pending.add(image);
    try {
      const shrunk = await shrinkProfilePhoto(image);
      if (!this.isPicked(image) && this.picks.length < MAX_PLAYER_PHOTOS) {
        this.picks = [...this.picks, { image, shrunk }];
      }
    } finally {
      this.pending.delete(image);
    }
    this.render();
    this.host.changed();
  }

  private async addPhotos(input: HTMLInputElement): Promise<void> {
    const files: File[] = Array.from(input.files ?? []);
    input.value = '';
    await this.host.libraryReady();
    const shown = this.browsing();
    if (shown === null || files.length === 0) {
      return;
    }
    const room = this.library.uploadRoom(shown.id);
    if (files.length > room) {
      this.showError(t('tooManyPhotos', { max: this.library.maxPhotos(shown.id), room }));
      return;
    }
    for (const file of files) {
      const photo = await createPhotoFromFile(this.host.cropper, file);
      if (photo === null) {
        continue;
      }
      await this.library.update(shown.id, { photos: [...this.photosOf(shown.id), photo] });
      this.render();
      await this.pick(photo.image);
    }
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.clearError();
    try {
      await action();
    } catch (error) {
      if (error instanceof PhotoStorageError) {
        this.showError(t('photoSetsStorageFailed'));
        return;
      }
      if (error instanceof ImageFileError) {
        this.showError(`${t('imageFileUnusable', { file: error.fileName })} ${t(IMAGE_PROBLEM_KEYS[error.problem])}`);
        return;
      }
      if (error instanceof ProfilePhotoError) {
        console.warn('versus.profile_photo_too_big', { length: error.length });
        this.showError(t('versusPhotoTooBig'));
        return;
      }
      throw error;
    }
  }
}
