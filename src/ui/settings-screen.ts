import { ImageFileError, toBackgroundDataUrl, toPhotoDataUrl } from '../settings/image-files';
import {
  MAX_PHOTOS,
  StorageFullError,
  normalizeName,
  type Settings,
} from '../settings/settings-store';
import { requireElement } from './dom';

const FILLED_PREVIEW_CLASS = 'background-preview--filled';

export interface SettingsHost {
  current(): Settings;
  commit(next: Settings): void;
  back(): void;
}

export class SettingsScreen {
  private readonly nameInput: HTMLInputElement = requireElement('settings-name', HTMLInputElement);
  private readonly preview: HTMLDivElement = requireElement(
    'settings-background-preview',
    HTMLDivElement,
  );
  private readonly backgroundFile: HTMLInputElement = requireElement(
    'settings-background-file',
    HTMLInputElement,
  );
  private readonly photoFile: HTMLInputElement = requireElement(
    'settings-photo-file',
    HTMLInputElement,
  );
  private readonly photoList: HTMLUListElement = requireElement('settings-photos', HTMLUListElement);
  private readonly errorText: HTMLParagraphElement = requireElement(
    'settings-error',
    HTMLParagraphElement,
  );

  constructor(private readonly host: SettingsHost) {
    requireElement('settings-back', HTMLButtonElement).addEventListener('click', () => host.back());
    requireElement('settings-background-reset', HTMLButtonElement).addEventListener('click', () =>
      this.apply({ ...host.current(), background: null }),
    );
    this.nameInput.addEventListener('change', () =>
      this.apply({ ...host.current(), name: normalizeName(this.nameInput.value) }),
    );
    this.backgroundFile.addEventListener('change', () => {
      void this.run(() => this.chooseBackground());
    });
    this.photoFile.addEventListener('change', () => {
      void this.run(() => this.addPhotos());
    });
  }

  refresh(): void {
    const settings = this.host.current();
    this.nameInput.value = settings.name;
    this.preview.style.backgroundImage =
      settings.background === null ? '' : `url("${settings.background}")`;
    this.preview.classList.toggle(FILLED_PREVIEW_CLASS, settings.background !== null);
    this.photoList.replaceChildren(
      ...settings.photos.map((photo: string, index: number) => this.photoItem(photo, index)),
    );
  }

  private photoItem(photo: string, index: number): HTMLLIElement {
    const item = document.createElement('li');
    item.className = 'photos__item';
    const image = document.createElement('img');
    image.className = 'photos__image';
    image.src = photo;
    image.alt = `넣은 사진 ${index + 1}`;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'photos__remove';
    remove.setAttribute('aria-label', `넣은 사진 ${index + 1} 지우기`);
    const mark = document.createElement('span');
    mark.className = 'photos__remove-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '×';
    remove.append(mark);
    remove.addEventListener('click', () => {
      const settings = this.host.current();
      this.apply({
        ...settings,
        photos: settings.photos.filter((_: string, photoIndex: number) => photoIndex !== index),
      });
    });
    item.append(image, remove);
    return item;
  }

  private async chooseBackground(): Promise<void> {
    const file = this.backgroundFile.files?.item(0) ?? null;
    this.backgroundFile.value = '';
    if (file === null) {
      return;
    }
    const background = await toBackgroundDataUrl(file);
    this.apply({ ...this.host.current(), background });
  }

  private async addPhotos(): Promise<void> {
    const files: File[] = Array.from(this.photoFile.files ?? []);
    this.photoFile.value = '';
    const room = MAX_PHOTOS - this.host.current().photos.length;
    if (files.length > room) {
      this.showError(`사진은 ${MAX_PHOTOS}장까지 넣을 수 있습니다. 지금은 ${room}장 더 넣을 수 있습니다.`);
      return;
    }
    const added = await Promise.all(files.map((file: File) => toPhotoDataUrl(file)));
    const settings = this.host.current();
    this.apply({ ...settings, photos: [...settings.photos, ...added] });
  }

  private apply(next: Settings): void {
    this.clearError();
    try {
      this.host.commit(next);
    } catch (error) {
      if (error instanceof StorageFullError) {
        this.showError(error.message);
      } else {
        throw error;
      }
    }
    this.refresh();
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.clearError();
    try {
      await action();
    } catch (error) {
      if (error instanceof ImageFileError) {
        this.showError(error.message);
        return;
      }
      throw error;
    }
  }

  private showError(message: string): void {
    this.errorText.textContent = message;
    this.errorText.hidden = false;
  }

  private clearError(): void {
    this.errorText.textContent = '';
    this.errorText.hidden = true;
  }
}
