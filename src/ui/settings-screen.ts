import { currentLocale, t } from '../i18n/i18n';
import { isLocale, type Locale } from '../i18n/locale';
import type { MessageKey } from '../i18n/messages';
import { ImageFileError, toBackgroundDataUrl, type ImageFileProblem } from '../settings/image-files';
import type { PhotoEntry } from '../settings/photo-entry';
import {
  MAX_PHOTOS,
  StorageFullError,
  normalizeName,
  type Settings,
} from '../settings/settings-store';
import { requireElement } from './dom';
import { PhotoCropper } from './photo-cropper';
import { createPhotoFromFile, editPhoto } from './photo-editing';

const FILLED_PREVIEW_CLASS = 'background-preview--filled';
const IMAGE_PROBLEM_KEYS: Readonly<Record<ImageFileProblem, MessageKey>> = {
  notImage: 'imageNotImage',
  unreadable: 'imageUnreadable',
};

export interface SettingsHost {
  current(): Settings;
  commit(next: Settings): void;
  changeLocale(locale: Locale): void;
  back(): void;
}

export class SettingsScreen {
  private readonly nameInput: HTMLInputElement = requireElement('settings-name', HTMLInputElement);
  private readonly languageSelect: HTMLSelectElement = requireElement(
    'settings-language',
    HTMLSelectElement,
  );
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
  private readonly cropper: PhotoCropper = new PhotoCropper();

  constructor(private readonly host: SettingsHost) {
    requireElement('settings-back', HTMLButtonElement).addEventListener('click', () => host.back());
    requireElement('settings-background-reset', HTMLButtonElement).addEventListener('click', () =>
      this.apply({ ...host.current(), background: null }),
    );
    this.nameInput.addEventListener('change', () =>
      this.apply({ ...host.current(), name: normalizeName(this.nameInput.value) }),
    );
    this.languageSelect.addEventListener('change', () => this.chooseLanguage());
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
    this.languageSelect.value = currentLocale();
    this.preview.style.backgroundImage =
      settings.background === null ? '' : `url("${settings.background}")`;
    this.preview.classList.toggle(FILLED_PREVIEW_CLASS, settings.background !== null);
    this.photoList.replaceChildren(
      ...settings.photos.map((photo: PhotoEntry, index: number) => this.photoItem(photo, index)),
    );
  }

  private photoItem(photo: PhotoEntry, index: number): HTMLLIElement {
    const item = document.createElement('li');
    item.className = 'photos__item';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'photos__edit';
    edit.setAttribute('aria-label', t('photoEditAria', { index: index + 1 }));
    edit.addEventListener('click', () => {
      void this.run(() => this.reeditPhoto(index));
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
      const settings = this.host.current();
      this.apply({
        ...settings,
        photos: settings.photos.filter((_: PhotoEntry, photoIndex: number) => photoIndex !== index),
      });
    });
    item.append(edit, remove);
    return item;
  }

  private chooseLanguage(): void {
    const locale = this.languageSelect.value;
    if (!isLocale(locale)) {
      throw new Error(`Unknown language "${locale}". Check the options of #settings-language in index.html.`);
    }
    this.clearError();
    this.host.changeLocale(locale);
    this.refresh();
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
      this.showError(t('tooManyPhotos', { max: MAX_PHOTOS, room }));
      return;
    }
    for (const file of files) {
      const photo = await createPhotoFromFile(this.cropper, file);
      if (photo !== null) {
        const settings = this.host.current();
        this.apply({ ...settings, photos: [...settings.photos, photo] });
      }
    }
  }

  private async reeditPhoto(index: number): Promise<void> {
    const current = this.host.current().photos[index];
    if (current === undefined) {
      return;
    }
    const edited = await editPhoto(this.cropper, current);
    if (edited === null) {
      return;
    }
    const settings = this.host.current();
    this.apply({
      ...settings,
      photos: settings.photos.map((photo: PhotoEntry, photoIndex: number) => (photoIndex === index ? edited : photo)),
    });
  }

  private apply(next: Settings): void {
    this.clearError();
    try {
      this.host.commit(next);
    } catch (error) {
      if (error instanceof StorageFullError) {
        this.showError(t('storageFull'));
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
        this.showError(`${t('imageFileUnusable', { file: error.fileName })} ${t(IMAGE_PROBLEM_KEYS[error.problem])}`);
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
