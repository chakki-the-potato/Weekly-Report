import { t } from '../i18n/i18n';
import type { StoredDocument } from '../document/document-store';
import { applyReportClasses, sanitizeHtml } from '../document/sanitize-html';
import { DocumentPages } from './document-pages';
import { requireElement } from './dom';

/** Draws the document area: the bar above the page, and either the built-in report or the user's editable document. */
export class DocumentView {
  private readonly pages: HTMLDivElement = requireElement('report-pages', HTMLDivElement);
  private readonly message: HTMLParagraphElement = document.createElement('p');
  private bar: HTMLDivElement = document.createElement('div');
  private sheets: DocumentPages | null = null;

  constructor(private readonly edited: (html: string) => void) {
    this.message.className = 'document-bar__message';
    this.message.setAttribute('role', 'alert');
    this.message.hidden = true;
  }

  get editablePage(): HTMLElement | null {
    return this.sheets?.root ?? null;
  }

  showReportBar(): void {
    this.sheets?.destroy();
    this.sheets = null;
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
    this.sheets?.destroy();
    const sheets = new DocumentPages(sanitizeHtml(stored.html));
    sheets.root.addEventListener('input', () => {
      applyReportClasses(sheets.root);
      sheets.schedule();
      this.edited(sheets.html());
    });
    this.sheets = sheets;
    this.pages.replaceChildren(this.bar, sheets.root);
  }

  showMessage(text: string): void {
    this.message.textContent = text;
    this.message.hidden = false;
    this.bar.hidden = false;
  }

  clearMessage(): void {
    this.message.textContent = '';
    this.message.hidden = true;
    if (this.sheets === null) {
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
