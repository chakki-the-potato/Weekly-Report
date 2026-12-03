import { requireElement } from './dom';

export type RibbonTab = 'home' | 'insert';

const ACTIVE_CLASS = 'ribbon__tab--active';

/** Switches the toolbar row between the Home tools and the Insert tools when their tabs are pressed. */
export class RibbonTabs {
  private readonly tabs: readonly HTMLButtonElement[];
  private readonly panels: readonly HTMLElement[];

  constructor() {
    const ribbon = requireElement('ribbon', HTMLDivElement);
    this.tabs = Array.from(ribbon.querySelectorAll<HTMLButtonElement>('button[data-ribbon-tab]'));
    this.panels = Array.from(ribbon.querySelectorAll<HTMLElement>('[data-ribbon-panel]'));
    for (const tab of this.tabs) {
      tab.addEventListener('click', () => this.show(tab.dataset.ribbonTab === 'insert' ? 'insert' : 'home'));
    }
  }

  show(name: RibbonTab): void {
    for (const tab of this.tabs) {
      const active = tab.dataset.ribbonTab === name;
      tab.classList.toggle(ACTIVE_CLASS, active);
      tab.setAttribute('aria-pressed', String(active));
    }
    for (const panel of this.panels) {
      panel.hidden = panel.dataset.ribbonPanel !== name;
    }
  }
}
