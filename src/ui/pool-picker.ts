import { t } from '../i18n/i18n';
import type { PhotoEntry } from '../settings/photo-entry';
import { requireElement } from './dom';

const PICKED_CLASS = 'is-picked';
const PICK_MARK = '✓';

export class PoolPicker {
  private readonly dialog: HTMLDialogElement = requireElement('pool-dialog', HTMLDialogElement);
  private readonly list: HTMLUListElement = requireElement('pool-list', HTMLUListElement);
  private readonly empty: HTMLParagraphElement = requireElement('pool-empty', HTMLParagraphElement);
  private readonly applyButton: HTMLButtonElement = requireElement('pool-apply', HTMLButtonElement);
  private photos: readonly PhotoEntry[] = [];
  private taken: ReadonlySet<string> = new Set<string>();
  private chosen: readonly string[] = [];
  private limit = 0;
  private settle: ((photos: PhotoEntry[]) => void) | null = null;

  constructor() {
    requireElement('pool-cancel', HTMLButtonElement).addEventListener('click', () => this.dialog.close());
    this.applyButton.addEventListener('click', () => {
      const picked = this.photos.filter((photo: PhotoEntry) => this.chosen.includes(photo.image));
      this.finish(picked);
      this.dialog.close();
    });
    this.dialog.addEventListener('close', () => this.finish([]));
  }

  choose(pool: readonly PhotoEntry[], taken: readonly PhotoEntry[], limit: number): Promise<PhotoEntry[]> {
    this.finish([]);
    this.photos = pool;
    this.taken = new Set<string>(taken.map((photo: PhotoEntry) => photo.image));
    this.chosen = [];
    this.limit = limit;
    this.render();
    this.dialog.showModal();
    return new Promise<PhotoEntry[]>((resolve: (photos: PhotoEntry[]) => void) => {
      this.settle = resolve;
    });
  }

  private finish(photos: PhotoEntry[]): void {
    const settle = this.settle;
    this.settle = null;
    settle?.(photos);
  }

  private render(): void {
    this.empty.hidden = this.photos.length > 0;
    this.applyButton.textContent = t('poolPickApply', { count: this.chosen.length });
    this.applyButton.disabled = this.chosen.length === 0;
    this.list.replaceChildren(...this.photos.map((photo: PhotoEntry, index: number) => this.item(photo, index)));
  }

  private item(photo: PhotoEntry, index: number): HTMLLIElement {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const taken = this.taken.has(photo.image);
    const picked = this.chosen.includes(photo.image);
    button.type = 'button';
    button.className = 'pick';
    button.classList.toggle(PICKED_CLASS, picked);
    button.setAttribute('aria-pressed', String(picked));
    button.setAttribute('aria-label', t('poolPickAria', { index: index + 1 }));
    button.disabled = taken || (!picked && this.chosen.length >= this.limit);
    const image = document.createElement('img');
    image.src = photo.image;
    image.alt = '';
    const mark = document.createElement('span');
    mark.className = 'pick__mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = PICK_MARK;
    button.append(image, mark);
    button.addEventListener('click', () => {
      this.chosen = picked
        ? this.chosen.filter((image: string) => image !== photo.image)
        : [...this.chosen, photo.image];
      this.render();
    });
    item.append(button);
    return item;
  }
}
