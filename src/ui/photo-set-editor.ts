import { t } from '../i18n/i18n';
import type { PhotoLibrary } from '../settings/photo-library';
import type { PhotoEntry } from '../settings/photo-entry';
import type { PhotoSet } from '../settings/photo-set-store';
import { MAX_PHOTOS, normalizeName } from '../settings/settings-store';
import { requireElement } from './dom';
import type { PhotoCropper } from './photo-cropper';
import { createPhotoFromFile, editPhoto } from './photo-editing';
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
    this.nameInput.value = active.name;
    this.deleteButton.hidden = sets.length <= 1;
    this.count.textContent = t('photoCount', { count: active.photos.length, max: MAX_PHOTOS });
    this.photoList.replaceChildren(
      ...active.photos.map((photo: PhotoEntry, index: number) => this.photoItem(active, photo, index)),
    );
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
    await this.library.create(t('newSetName', { n: this.library.sets().length + 1 }));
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
    const room = MAX_PHOTOS - active.photos.length;
    if (files.length > room) {
      this.host.showError(t('tooManyPhotos', { max: MAX_PHOTOS, room }));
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
    await this.replacePhotos(
      id,
      this.photosOf(id).map((photo: PhotoEntry, photoIndex: number) => (photoIndex === index ? edited : photo)),
    );
  }
}
