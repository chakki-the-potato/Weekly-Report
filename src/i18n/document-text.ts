import { currentLocale, t } from './i18n';
import { isMessageKey, type MessageKey } from './messages';

const TEXT_ATTRIBUTE = 'data-i18n';
const ATTRIBUTE_TARGETS: Readonly<Record<string, string>> = {
  'data-i18n-aria-label': 'aria-label',
  'data-i18n-placeholder': 'placeholder',
  'data-i18n-href': 'href',
};

function keyOf(element: Element, attribute: string): MessageKey {
  const key = element.getAttribute(attribute) ?? '';
  if (!isMessageKey(key)) {
    throw new Error(
      `Unknown message key "${key}" in ${attribute}. Add it to src/i18n/messages-ko.ts and messages-en.ts.`,
    );
  }
  return key;
}

export function applyDocumentText(): void {
  document.documentElement.lang = currentLocale();
  for (const element of document.querySelectorAll(`[${TEXT_ATTRIBUTE}]`)) {
    element.textContent = t(keyOf(element, TEXT_ATTRIBUTE));
  }
  for (const [source, target] of Object.entries(ATTRIBUTE_TARGETS)) {
    for (const element of document.querySelectorAll(`[${source}]`)) {
      element.setAttribute(target, t(keyOf(element, source)));
    }
  }
}
