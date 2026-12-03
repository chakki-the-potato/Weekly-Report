import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { DocumentFileError, importDocument, type DocumentFileProblem } from '../document/document-import';
import { clearDocument, loadDocument, saveDocument, type StoredDocument } from '../document/document-store';
import { StorageFullError } from '../settings/settings-store';
import { DocumentDrop } from './document-drop';
import { DocumentSection } from './document-section';
import { DocumentView } from './document-view';
import { requireElement } from './dom';
import { RibbonCommands } from './ribbon-commands';
import { RibbonTabs } from './ribbon-tabs';

const SAVE_DELAY_MS = 600;
const PROBLEM_KEYS: Readonly<Record<DocumentFileProblem, MessageKey>> = {
  unsupported: 'documentUnsupported',
  unreadable: 'documentUnreadable',
  noText: 'documentNoText',
};

/**
 * Owns the user's own document: importing a dropped or chosen file, autosaving edits,
 * and switching the document area between it and the built-in report.
 */
export class DocumentController {
  private stored: StoredDocument | null = loadDocument();
  private saveTimer = 0;
  private readonly status: HTMLSpanElement = requireElement('appbar-status', HTMLSpanElement);
  private readonly loading: HTMLDivElement = requireElement('document-loading', HTMLDivElement);
  private readonly view: DocumentView = new DocumentView((html: string) => this.edited(html));
  private readonly ribbon: RibbonCommands = new RibbonCommands(() => this.view.editablePage);
  private readonly tabs: RibbonTabs = new RibbonTabs();
  private readonly section: DocumentSection = new DocumentSection({
    chosen: (file: File) => {
      void this.importFile(file);
    },
    reset: () => this.reset(),
  });

  constructor(private readonly renderReport: () => void) {
    new DocumentDrop(requireElement('docwin', HTMLElement), (file: File) => {
      void this.importFile(file);
    });
    requireElement('ribbon-insert-file', HTMLButtonElement).addEventListener('click', () => this.section.open());
  }

  render(): void {
    if (this.stored === null) {
      this.renderReport();
      this.view.showReportBar();
    } else {
      this.view.showDocument(this.stored);
    }
    this.ribbon.setEnabled(this.stored !== null);
    this.section.show(this.stored);
  }

  private async importFile(file: File): Promise<void> {
    this.showError(null);
    this.loading.hidden = false;
    try {
      const stored = await importDocument(file);
      saveDocument(stored);
      this.stored = stored;
      this.render();
      this.tabs.show('home');
    } catch (error) {
      if (error instanceof DocumentFileError) {
        this.showError(t(PROBLEM_KEYS[error.problem], { file: error.fileName }));
      } else if (error instanceof StorageFullError) {
        this.showError(t('documentStorageFull'));
      } else {
        throw error;
      }
    } finally {
      this.loading.hidden = true;
    }
  }

  private reset(): void {
    window.clearTimeout(this.saveTimer);
    clearDocument();
    this.stored = null;
    this.status.textContent = t('appbarSaved');
    this.showError(null);
    this.render();
  }

  private edited(html: string): void {
    if (this.stored === null) {
      return;
    }
    this.stored = { ...this.stored, html };
    this.status.textContent = t('appbarSaving');
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.save(), SAVE_DELAY_MS);
  }

  private save(): void {
    if (this.stored === null) {
      return;
    }
    try {
      saveDocument(this.stored);
      this.status.textContent = t('appbarSaved');
      this.showError(null);
    } catch (error) {
      if (error instanceof StorageFullError) {
        this.status.textContent = t('appbarNotSaved');
        this.showError(t('documentStorageFull'));
        return;
      }
      throw error;
    }
  }

  private showError(text: string | null): void {
    if (text === null) {
      this.view.clearMessage();
    } else {
      this.view.showMessage(text);
    }
    this.section.showError(text);
  }
}
