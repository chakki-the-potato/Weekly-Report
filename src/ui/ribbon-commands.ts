import { requireElement } from './dom';

/**
 * Makes the toolbar buttons format the user's editable document: bold, italic, alignment,
 * bullets and paragraph styles. The buttons stay disabled while the built-in report is shown.
 */
export class RibbonCommands {
  private readonly buttons: readonly HTMLButtonElement[];

  constructor(private readonly target: () => HTMLElement | null) {
    this.buttons = Array.from(
      requireElement('ribbon', HTMLDivElement).querySelectorAll<HTMLButtonElement>('button[data-command]'),
    );
    for (const button of this.buttons) {
      button.addEventListener('mousedown', (event: MouseEvent) => event.preventDefault());
      button.addEventListener('click', () => this.run(button));
    }
  }

  setEnabled(enabled: boolean): void {
    for (const button of this.buttons) {
      button.disabled = !enabled;
    }
  }

  private run(button: HTMLButtonElement): void {
    const page = this.target();
    const command = button.dataset.command;
    if (page === null || command === undefined) {
      return;
    }
    const selection = window.getSelection();
    if (selection === null || selection.rangeCount === 0 || !page.contains(selection.anchorNode)) {
      page.focus();
    }
    document.execCommand(command, false, button.dataset.value);
  }
}
