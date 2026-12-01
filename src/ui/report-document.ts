import type { Locale } from '../i18n/locale';
import { requireElement } from './dom';
import { currentWeekLabel } from './report-period';

const TITLE_SELECTOR = '[data-report-title]';
const PERIOD_SELECTOR = '[data-report-period]';

function fill(pages: DocumentFragment, selector: string, text: string): void {
  const element = pages.querySelector(selector);
  if (element === null) {
    throw new Error(`Report template has no ${selector} element. Check the report templates in index.html.`);
  }
  element.textContent = text;
}

export function renderReport(locale: Locale, title: string, today: Date): void {
  const template = requireElement(`report-${locale}`, HTMLTemplateElement);
  const pages = document.importNode(template.content, true);
  fill(pages, TITLE_SELECTOR, title);
  fill(pages, PERIOD_SELECTOR, currentWeekLabel(today, locale));
  requireElement('report-pages', HTMLDivElement).replaceChildren(pages);
}
