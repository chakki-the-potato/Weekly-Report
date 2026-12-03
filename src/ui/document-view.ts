import { t } from '../i18n/i18n';
import type { StoredDocument } from '../document/document-store';
import { applyReportClasses, sanitizeHtml } from '../document/sanitize-html';
import { requireElement } from './dom';

const IMPORTED_PAGE_CLASS = 'page page--imported';

/** Draws the document area: the bar above the page, and either the built-in report or the user's editable document. */
export class DocumentView {
  private readonly pages: HTMLDivElement = requireElement('report-pages', HTMLDivElement);
  private readonly message: HTMLParagraphElement = document.createElement('p');
  private bar: HTMLDivElement = document.createElement('div');
  private page: HTMLElement | null = null;

  constructor(private readonly edited: (html: string) => void) {
    this.message.className = 'document-bar__message';
    this.message.setAttribute('role', 'alert');
    this.message.hidden = true;
  }

  get editablePage(): HTMLElement | null {
    return this.page;
  }

  showReportBar(): void {
    this.page = null;
    this.bar = this.createBar();
    this.bar.hidden = this.message.hidden;
    this.pages.prepend(this.bar);
  }

  showDocument(stored: StoredDocument): void {
    this.bar = this.createBar();
    const name = document.createElement('span');
    name.className = 'document-bar__name';
    name.textContent = stored.fileName;
    const note = document.createElement('span');
    note.className = 'document-bar__note';
    note.textContent = t('documentEditNote');
    this.bar.prepend(name, note);
    const page = document.createElement('article');
    page.className = IMPORTED_PAGE_CLASS;
    page.contentEditable = 'true';
    page.spellcheck = false;
    page.append(sanitizeHtml(stored.html));
    page.addEventListener('input', () => {
      applyReportClasses(page);
      this.edited(page.innerHTML);
    });
    this.page = page;
    this.pages.replaceChildren(this.bar, page);
  }

  showMessage(text: string): void {
    this.message.textContent = text;
    this.message.hidden = false;
    this.bar.hidden = false;
  }

  clearMessage(): void {
    this.message.textContent = '';
    this.message.hidden = true;
    if (this.page === null) {
      this.bar.hidden = true;
    }
  }

  private createBar(): HTMLDivElement {
    const bar = document.createElement('div');
    bar.className = 'document-bar';
    bar.append(this.message);
    return bar;
  }
}
