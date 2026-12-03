const PAGE_CLASS = 'page page--imported';
const PAGE_SELECTOR = '.page--imported';
const HEIGHT_TOLERANCE_PX = 1;

interface SavedSelection {
  readonly anchorNode: Node;
  readonly anchorOffset: number;
  readonly focusNode: Node;
  readonly focusOffset: number;
}

function nodeLength(node: Node): number {
  return node.nodeType === Node.TEXT_NODE ? (node.textContent ?? '').length : node.childNodes.length;
}

function saveSelection(root: HTMLElement): SavedSelection | null {
  const selection = window.getSelection();
  if (selection === null || selection.anchorNode === null || selection.focusNode === null) {
    return null;
  }
  if (!root.contains(selection.anchorNode)) {
    return null;
  }
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  return { anchorNode, anchorOffset, focusNode, focusOffset };
}

function restoreSelection(saved: SavedSelection | null): void {
  const selection = window.getSelection();
  if (saved === null || selection === null || !saved.anchorNode.isConnected || !saved.focusNode.isConnected) {
    return;
  }
  if (saved.anchorOffset > nodeLength(saved.anchorNode) || saved.focusOffset > nodeLength(saved.focusNode)) {
    return;
  }
  const unchanged =
    selection.anchorNode === saved.anchorNode &&
    selection.anchorOffset === saved.anchorOffset &&
    selection.focusNode === saved.focusNode &&
    selection.focusOffset === saved.focusOffset;
  if (!unchanged) {
    selection.setBaseAndExtent(saved.anchorNode, saved.anchorOffset, saved.focusNode, saved.focusOffset);
  }
}

/**
 * Lays an editable document out on report-sized pages. Whole blocks move to the next page when a
 * page overflows and back when there is room again; the content itself is never changed.
 */
export class DocumentPages {
  readonly root: HTMLDivElement = document.createElement('div');
  private readonly resize: ResizeObserver;
  private frame = 0;
  private width = 0;

  constructor(content: DocumentFragment) {
    this.root.className = 'document-sheets';
    this.root.contentEditable = 'true';
    this.root.spellcheck = false;
    const first = this.createPage();
    first.append(content);
    this.root.append(first);
    this.resize = new ResizeObserver((entries: ResizeObserverEntry[]) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width !== this.width) {
        this.width = width;
        this.schedule();
      }
    });
    this.resize.observe(this.root);
    this.root.addEventListener('load', () => this.schedule(), true);
  }

  html(): string {
    return this.pages()
      .map((page: HTMLElement) => page.innerHTML)
      .join('');
  }

  schedule(): void {
    window.cancelAnimationFrame(this.frame);
    this.frame = window.requestAnimationFrame(() => this.reflow());
  }

  destroy(): void {
    window.cancelAnimationFrame(this.frame);
    this.resize.disconnect();
  }

  private createPage(): HTMLElement {
    const page = document.createElement('article');
    page.className = PAGE_CLASS;
    return page;
  }

  private pages(): HTMLElement[] {
    return Array.from(this.root.children).filter(
      (child: Element): child is HTMLElement => child instanceof HTMLElement && child.matches(PAGE_SELECTOR),
    );
  }

  private gatherStrayNodes(): void {
    let current: HTMLElement | null = null;
    for (const node of Array.from(this.root.childNodes)) {
      if (node instanceof HTMLElement && node.matches(PAGE_SELECTOR)) {
        current = node;
        continue;
      }
      if (current === null) {
        current = this.createPage();
        this.root.insertBefore(current, node);
      }
      current.append(node);
    }
    if (current === null) {
      const page = this.createPage();
      const paragraph = document.createElement('p');
      paragraph.append(document.createElement('br'));
      page.append(paragraph);
      this.root.append(page);
    }
  }

  private overflows(page: HTMLElement, limit: number): boolean {
    return page.offsetHeight > limit + HEIGHT_TOLERANCE_PX;
  }

  private reflow(): void {
    if (this.root.offsetWidth === 0) {
      return;
    }
    const saved = saveSelection(this.root);
    this.gatherStrayNodes();
    const pages = this.pages();
    const limit = parseFloat(window.getComputedStyle(pages[0]).minHeight);
    for (let index = 0; index < pages.length; index += 1) {
      const page = pages[index];
      while (page.childNodes.length > 1 && this.overflows(page, limit)) {
        let next = pages[index + 1];
        if (next === undefined) {
          next = this.createPage();
          page.after(next);
          pages.splice(index + 1, 0, next);
        }
        next.prepend(page.lastChild as Node);
      }
      let next = pages[index + 1];
      while (next !== undefined && next.firstChild !== null && !this.overflows(page, limit)) {
        const moved = next.firstChild;
        const hadContent = page.childNodes.length > 0;
        page.append(moved);
        if (hadContent && this.overflows(page, limit)) {
          next.prepend(moved);
          break;
        }
        if (next.firstChild === null) {
          next.remove();
          pages.splice(index + 1, 1);
          next = pages[index + 1];
        }
      }
    }
    restoreSelection(saved);
  }
}
