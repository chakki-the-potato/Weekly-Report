import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { ImageFileError, type ImageFileProblem } from '../settings/image-files';
import type { PhotoEntry } from '../settings/photo-entry';
import type { PhotoLibrary } from '../settings/photo-library';
import { PhotoStorageError, type PhotoSet } from '../settings/photo-set-store';
import { MAX_PHOTOS } from '../settings/settings-store';
import { MAX_PLAYER_PHOTOS } from '../versus/protocol';
import { ProfilePhotoError, photoFromFile, shrinkProfilePhoto } from '../versus/profile-photo';
import { requireElement } from './dom';
import { attachSetScroller } from './set-scroller';

const ACTIVE_CHIP_CLASS = 'is-active';
const PICKED_CLASS = 'is-picked';
const PICK_ID_PREFIX = 'versus-pick-';
const PICK_MARK = '✓';
const IMAGE_PROBLEM_KEYS: Readonly<Record<ImageFileProblem, MessageKey>> = {
  notImage: 'imageNotImage',
  unreadable: 'imageUnreadable',
};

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

  constructor(
    private readonly library: PhotoLibrary,
    private readonly libraryReady: () => Promise<void>,
    private readonly changed: () => void,
  ) {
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
    void this.libraryReady().then(() => this.render());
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
    const photos = shown?.photos ?? [];
    this.list.replaceChildren(
      ...photos.map((photo: PhotoEntry, index: number) => this.item(shown?.name ?? '', photo, index)),
    );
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
      this.changed();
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
    this.changed();
  }

  private async addPhotos(input: HTMLInputElement): Promise<void> {
    const files: File[] = Array.from(input.files ?? []);
    input.value = '';
    await this.libraryReady();
    const shown = this.browsing();
    if (shown === null || files.length === 0) {
      return;
    }
    const room = MAX_PHOTOS - shown.photos.length;
    if (files.length > room) {
      this.showError(t('tooManyPhotos', { max: MAX_PHOTOS, room }));
      return;
    }
    for (const file of files) {
      const photo = await photoFromFile(file);
      const current = this.library.sets().find((set: PhotoSet) => set.id === shown.id)?.photos ?? [];
      await this.library.update(shown.id, { photos: [...current, photo] });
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
