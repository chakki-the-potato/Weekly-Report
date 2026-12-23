import { currentLocale, t } from '../i18n/i18n';
import { isLocale, type Locale } from '../i18n/locale';
import type { MessageKey } from '../i18n/messages';
import { normalizeNickname } from '../leaderboard/score-api';
import { ImageFileError, toBackgroundDataUrl, type ImageFileProblem } from '../settings/image-files';
import type { PhotoLibrary } from '../settings/photo-library';
import { PhotoStorageError } from '../settings/photo-set-store';
import { StorageFullError, normalizeName, type Settings } from '../settings/settings-store';
import { requireElement } from './dom';
import type { PhotoCropper } from './photo-cropper';
import { PhotoSetEditor } from './photo-set-editor';
import type { PoolPicker } from './pool-picker';

const FILLED_PREVIEW_CLASS = 'background-preview--filled';
const IMAGE_PROBLEM_KEYS: Readonly<Record<ImageFileProblem, MessageKey>> = {
  notImage: 'imageNotImage',
  unreadable: 'imageUnreadable',
};

export interface SettingsHost {
  readonly library: PhotoLibrary;
  readonly cropper: PhotoCropper;
  readonly poolPicker: PoolPicker;
  current(): Settings;
  commit(next: Settings): void;
  changeLocale(locale: Locale): void;
  back(): void;
}

export class SettingsScreen {
  private readonly nameInput: HTMLInputElement = requireElement('settings-name', HTMLInputElement);
  private readonly nicknameInput: HTMLInputElement = requireElement('settings-nickname', HTMLInputElement);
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
  private readonly errorText: HTMLParagraphElement = requireElement(
    'settings-error',
    HTMLParagraphElement,
  );
  private readonly photoEditor: PhotoSetEditor;

  constructor(private readonly host: SettingsHost) {
    requireElement('settings-back', HTMLButtonElement).addEventListener('click', () => host.back());
    requireElement('settings-background-reset', HTMLButtonElement).addEventListener('click', () =>
      this.apply({ ...host.current(), background: null }),
    );
    this.nameInput.addEventListener('change', () =>
      this.apply({ ...host.current(), name: normalizeName(this.nameInput.value) }),
    );
    this.nicknameInput.addEventListener('change', () =>
      this.apply({ ...host.current(), nickname: normalizeNickname(this.nicknameInput.value) }),
    );
    this.languageSelect.addEventListener('change', () => this.chooseLanguage());
    this.backgroundFile.addEventListener('change', () => {
      void this.run(() => this.chooseBackground());
    });
    this.photoEditor = new PhotoSetEditor(host.library, host.cropper, host.poolPicker, {
      run: (action: () => Promise<void>) => this.run(action),
      showError: (message: string) => this.showError(message),
    });
  }

  refresh(): void {
    const settings = this.host.current();
    this.nameInput.value = settings.name;
    this.nicknameInput.value = settings.nickname;
    this.languageSelect.value = currentLocale();
    this.preview.style.backgroundImage =
      settings.background === null ? '' : `url("${settings.background}")`;
    this.preview.classList.toggle(FILLED_PREVIEW_CLASS, settings.background !== null);
    this.photoEditor.render();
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
      if (error instanceof PhotoStorageError) {
        this.showError(t('photoSetsStorageFailed'));
        return;
      }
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
