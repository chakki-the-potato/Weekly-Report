const TOAST_ON_CLASS = 'is-on';

export class Toast {
  private timer: number | undefined = undefined;

  constructor(private readonly element: HTMLElement) {}

  show(text: string, durationMs: number): void {
    window.clearTimeout(this.timer);
    this.element.textContent = text;
    this.element.classList.add(TOAST_ON_CLASS);
    this.timer = window.setTimeout(() => this.hide(), durationMs);
  }

  hide(): void {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    this.element.classList.remove(TOAST_ON_CLASS);
  }
}
