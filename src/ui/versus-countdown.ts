import { requireElement } from './dom';

const SECOND_MS = 1000;

export class VersusCountdown {
  private readonly overlays: readonly HTMLElement[] = [
    requireElement('versus-countdown', HTMLDivElement),
    requireElement('versus-rival-countdown', HTMLDivElement),
  ];
  private readonly numbers: readonly HTMLElement[] = [
    requireElement('versus-countdown-number', HTMLParagraphElement),
    requireElement('versus-rival-countdown-number', HTMLParagraphElement),
  ];
  private readonly title: HTMLParagraphElement = requireElement('versus-countdown-title', HTMLParagraphElement);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private endsAt = 0;
  private done: (() => void) | null = null;

  start(title: string, durationMs: number, done: () => void): void {
    this.cancel();
    this.title.textContent = title;
    this.endsAt = performance.now() + durationMs;
    this.done = done;
    for (const overlay of this.overlays) {
      overlay.hidden = false;
    }
    this.tick();
  }

  cancel(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.done = null;
    for (const overlay of this.overlays) {
      overlay.hidden = true;
    }
  }

  private readonly tick = (): void => {
    this.timer = null;
    const remaining = this.endsAt - performance.now();
    if (remaining <= 0) {
      const done = this.done;
      this.cancel();
      done?.();
      return;
    }
    const label = String(Math.ceil(remaining / SECOND_MS));
    for (const number of this.numbers) {
      number.textContent = label;
    }
    this.timer = setTimeout(this.tick, remaining % SECOND_MS || SECOND_MS);
  };
}
