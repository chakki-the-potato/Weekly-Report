const TAG_CLASSES: Readonly<Record<string, string>> = {
  H1: 'doc-head__title',
  H2: 'doc-h2',
  H3: 'doc-h3',
  UL: 'doc-list',
  OL: 'doc-list',
  TABLE: 'doc-table',
};

const ALLOWED_TAGS: ReadonlySet<string> = new Set([
  'P', 'DIV', 'BR', 'SPAN',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'SUP', 'SUB',
  'UL', 'OL', 'LI', 'BLOCKQUOTE',
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD',
  'IMG',
]);

const DROPPED_WITH_CONTENT: ReadonlySet<string> = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH', 'LINK', 'META',
]);

const KEPT_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  IMG: ['src', 'alt'],
  TD: ['colspan', 'rowspan'],
  TH: ['colspan', 'rowspan'],
};

const TEXT_ALIGNS: ReadonlySet<string> = new Set(['left', 'center', 'right', 'justify']);

const SAFE_IMAGE_SOURCE = /^data:image\/(png|jpeg|gif|webp|bmp);base64,[a-z0-9+/=\s]+$/i;

function cleanAttributes(element: Element): void {
  const kept = KEPT_ATTRIBUTES[element.tagName] ?? [];
  const align = element instanceof HTMLElement ? element.style.textAlign : '';
  for (const name of element.getAttributeNames()) {
    if (!kept.includes(name)) {
      element.removeAttribute(name);
    }
  }
  if (element instanceof HTMLElement && TEXT_ALIGNS.has(align)) {
    element.style.textAlign = align;
  }
  applyReportClass(element);
}

function applyReportClass(element: Element): void {
  const className = TAG_CLASSES[element.tagName];
  if (className !== undefined) {
    element.className = className;
  }
}

/** Gives headings, lists and tables inside an edited page the report's own classes, as sanitizeHtml does. */
export function applyReportClasses(root: Element): void {
  for (const element of root.querySelectorAll(Object.keys(TAG_CLASSES).join(','))) {
    applyReportClass(element);
  }
}

function cleanNode(node: Node): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.remove();
      continue;
    }
    if (!(child instanceof Element)) {
      continue;
    }
    if (DROPPED_WITH_CONTENT.has(child.tagName)) {
      child.remove();
      continue;
    }
    cleanNode(child);
    if (!ALLOWED_TAGS.has(child.tagName)) {
      child.replaceWith(...Array.from(child.childNodes));
      continue;
    }
    if (child.tagName === 'IMG' && !SAFE_IMAGE_SOURCE.test(child.getAttribute('src') ?? '')) {
      child.remove();
      continue;
    }
    cleanAttributes(child);
  }
}

/**
 * Parses untrusted document HTML without running it and keeps only plain text formatting,
 * tables and inline data-URL images. Known tags get the report's own classes.
 */
export function sanitizeHtml(html: string): DocumentFragment {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  cleanNode(parsed.body);
  const fragment = document.createDocumentFragment();
  fragment.append(...Array.from(parsed.body.childNodes));
  return fragment;
}
