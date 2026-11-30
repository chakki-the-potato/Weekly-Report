const HIDE_KEY = ' ';
const TYPING_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

export interface HideModeHost {
  hide(): void;
  reveal(): void;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(TYPING_SELECTOR) !== null;
}

function hasOpenDialog(): boolean {
  return document.querySelector('dialog[open]') !== null;
}

export class HideMode {
  private hidden = false;

  constructor(private readonly host: HideModeHost) {
    window.addEventListener('keydown', this.onKeyDown);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== HIDE_KEY || event.repeat || isTyping(event.target) || hasOpenDialog()) {
      return;
    }
    event.preventDefault();
    this.hidden = !this.hidden;
    if (this.hidden) {
      this.host.hide();
    } else {
      this.host.reveal();
    }
  };
}
