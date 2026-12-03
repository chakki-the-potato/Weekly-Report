import { t } from '../i18n/i18n';
import type { PhotoLibrary } from '../settings/photo-library';
import type { PhotoEntry } from '../settings/photo-entry';
import type { PhotoSet } from '../settings/photo-set-store';
import { normalizeName } from '../settings/settings-store';
import { requireElement } from './dom';
import type { PhotoCropper } from './photo-cropper';
import { createPhotoFromFile, editPhoto } from './photo-editing';
import { createPhotoSlot } from './photo-slot';
import type { PoolPicker } from './pool-picker';
import { attachSetScroller } from './set-scroller';

const ACTIVE_CHIP_CLASS = 'is-active';
const DELETE_VALUE = 'delete';

export interface PhotoSetEditorHost {
  run(action: () => Promise<void>): Promise<void>;
  showError(message: string): void;
}

export class PhotoSetEditor {
  private readonly chips: HTMLDivElement = requireElement('settings-sets', HTMLDivElement);
  private readonly nameInput: HTMLInputElement = requireElement('settings-set-name', HTMLInputElement);
  private readonly deleteButton: HTMLButtonElement = requireElement('settings-set-delete', HTMLButtonElement);
  private readonly deleteDialog: HTMLDialogElement = requireElement('set-delete-dialog', HTMLDialogElement);
  private readonly photoFile: HTMLInputElement = requireElement('settings-photo-file', HTMLInputElement);
  private readonly cameraFile: HTMLInputElement = requireElement('settings-photo-camera', HTMLInputElement);
  private readonly photoList: HTMLUListElement = requireElement('settings-photos', HTMLUListElement);
  private readonly count: HTMLParagraphElement = requireElement('settings-photo-count', HTMLParagraphElement);

  constructor(
    private readonly library: PhotoLibrary,
    private readonly cropper: PhotoCropper,
    private readonly poolPicker: PoolPicker,
    private readonly host: PhotoSetEditorHost,
  ) {
    attachSetScroller(requireElement('settings-sets-scroller', HTMLDivElement));
    this.nameInput.addEventListener('change', () => {
      void this.host.run(() => this.rename());
    });
    this.deleteButton.addEventListener('click', () => {
      this.deleteDialog.returnValue = '';
      this.deleteDialog.showModal();
    });
    this.deleteDialog.addEventListener('close', () => {
      if (this.deleteDialog.returnValue === DELETE_VALUE) {
        void this.host.run(() => this.removeActive());
      }
    });
    for (const input of [this.photoFile, this.cameraFile]) {
      input.addEventListener('change', () => {
        void this.host.run(() => this.addPhotos(input));
      });
    }
  }

  render(): void {
    const active = this.library.active();
    if (active === null) {
      return;
    }
    const sets = this.library.sets();
    this.chips.replaceChildren(
      ...sets.map((set: PhotoSet) => this.setChip(set, set.id === active.id)),
      this.newSetChip(),
    );
    const isPool = this.library.isPool(active.id);
    this.nameInput.value = active.name;
    this.nameInput.disabled = isPool;
    this.deleteButton.hidden = isPool || sets.length <= 2;
    this.count.textContent = t('photoCount', { count: active.photos.length, max: this.library.maxPhotos(active.id) });
    const items = active.photos.map((photo: PhotoEntry, index: number) => this.photoItem(active, photo, index));
    if (active.photos.length < this.library.maxPhotos(active.id)) {
      items.push(this.slot(active));
    }
    this.photoList.replaceChildren(...items);
  }

  private slot(set: PhotoSet): HTMLLIElement {
    if (this.library.isPool(set.id)) {
      return createPhotoSlot(t('photoSlotUploadAria'), () => this.photoFile.click());
    }
    return createPhotoSlot(t('photoSlotPoolAria'), () => {
      void this.host.run(() => this.addFromPool(set.id));
    });
  }

  private async addFromPool(id: string): Promise<void> {
    const current = this.photosOf(id);
    const room = this.library.maxPhotos(id) - current.length;
    const chosen = await this.poolPicker.choose(this.library.pool().photos, current, room);
    if (chosen.length > 0) {
      await this.replacePhotos(id, [...this.photosOf(id), ...chosen]);
    }
  }

  private setChip(set: PhotoSet, isActive: boolean): HTMLButtonElement {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'sets__chip';
    chip.classList.toggle(ACTIVE_CHIP_CLASS, isActive);
    chip.setAttribute('role', 'tab');
    chip.setAttribute('aria-selected', String(isActive));
    const count = document.createElement('span');
    count.textContent = String(set.photos.length);
    chip.append(`${set.name} `, count);
    chip.addEventListener('click', () => {
      this.library.select(set.id);
      this.render();
    });
    return chip;
  }

  private newSetChip(): HTMLButtonElement {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'sets__chip sets__chip--new';
    chip.textContent = t('newSetChip');
    chip.addEventListener('click', () => {
      void this.host.run(() => this.createSet());
    });
    return chip;
  }

  private photoItem(set: PhotoSet, photo: PhotoEntry, index: number): HTMLLIElement {
    const item = document.createElement('li');
    item.className = 'photos__item';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'photos__edit';
    edit.setAttribute('aria-label', t('photoEditAria', { index: index + 1 }));
    edit.addEventListener('click', () => {
      void this.host.run(() => this.reeditPhoto(set.id, index));
    });
    const image = document.createElement('img');
    image.className = 'photos__image';
    image.src = photo.image;
    image.alt = '';
    edit.append(image);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'photos__remove';
    remove.setAttribute('aria-label', t('photoRemoveAria', { index: index + 1 }));
    const mark = document.createElement('span');
    mark.className = 'photos__remove-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '×';
    remove.append(mark);
    remove.addEventListener('click', () => {
      void this.host.run(() =>
        this.replacePhotos(
          set.id,
          this.photosOf(set.id).filter((_: PhotoEntry, photoIndex: number) => photoIndex !== index),
        ),
      );
    });
    item.append(edit, remove);
    return item;
  }

  private photosOf(id: string): readonly PhotoEntry[] {
    return this.library.sets().find((set: PhotoSet) => set.id === id)?.photos ?? [];
  }

  private async replacePhotos(id: string, photos: readonly PhotoEntry[]): Promise<void> {
    await this.library.update(id, { photos });
    this.render();
  }

  private async createSet(): Promise<void> {
    await this.library.create(t('newSetName', { n: this.library.sets().length }));
    this.render();
  }

  private async rename(): Promise<void> {
    const active = this.library.active();
    if (active === null) {
      return;
    }
    const name = normalizeName(this.nameInput.value);
    if (name !== '' && name !== active.name) {
      await this.library.update(active.id, { name });
    }
    this.render();
  }

  private async removeActive(): Promise<void> {
    const active = this.library.active();
    if (active === null) {
      return;
    }
    await this.library.remove(active.id);
    this.render();
  }

  private async addPhotos(input: HTMLInputElement): Promise<void> {
    const files: File[] = Array.from(input.files ?? []);
    input.value = '';
    const active = this.library.active();
    if (active === null) {
      return;
    }
    const room = this.library.uploadRoom(active.id);
    if (files.length > room) {
      this.host.showError(t('tooManyPhotos', { max: this.library.maxPhotos(active.id), room }));
      return;
    }
    for (const file of files) {
      const photo = await createPhotoFromFile(this.cropper, file);
      if (photo !== null) {
        await this.replacePhotos(active.id, [...this.photosOf(active.id), photo]);
      }
    }
  }

  private async reeditPhoto(id: string, index: number): Promise<void> {
    const current = this.photosOf(id)[index];
    if (current === undefined) {
      return;
    }
    const edited = await editPhoto(this.cropper, current);
    if (edited === null) {
      return;
    }
    await this.library.replacePhoto(current.image, edited);
    this.render();
  }
}
