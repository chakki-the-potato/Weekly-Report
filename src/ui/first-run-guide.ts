import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { tryStore } from '../settings/try-store';
import { requireElement } from './dom';

type GuideStep = 'drop' | 'merge' | 'hide' | 'done';

const STORAGE_KEY = 'weekly-report.guide.v1';
const DONE_VALUE = 'done';
const TOUCH_DEVICE_QUERY = '(pointer: coarse)';
const LAST_STEP_MS = 7000;

export class FirstRunGuide {
  private readonly line: HTMLParagraphElement = requireElement('game-guide', HTMLParagraphElement);
  private step: GuideStep = localStorage.getItem(STORAGE_KEY) === DONE_VALUE ? 'done' : 'drop';
  private timer: number | undefined = undefined;

  begin(): void {
    if (this.step !== 'done') {
      this.show('drop');
    }
  }

  dropped(): void {
    if (this.step === 'drop') {
      this.show('merge');
    }
  }

  merged(): void {
    if (this.step === 'drop' || this.step === 'merge') {
      this.show('hide');
      this.timer = window.setTimeout(() => this.finish(), LAST_STEP_MS);
    }
  }

  stop(): void {
    window.clearTimeout(this.timer);
    this.line.hidden = true;
    if (this.step === 'hide') {
      this.finish();
    }
  }

  private show(step: Exclude<GuideStep, 'done'>): void {
    window.clearTimeout(this.timer);
    this.step = step;
    this.line.textContent = t(this.messageOf(step));
    this.line.hidden = false;
  }

  private finish(): void {
    this.step = 'done';
    this.line.hidden = true;
    tryStore(STORAGE_KEY, DONE_VALUE);
  }

  private messageOf(step: Exclude<GuideStep, 'done'>): MessageKey {
    if (step === 'drop') {
      return 'guideDrop';
    }
    if (step === 'merge') {
      return 'guideMerge';
    }
    return window.matchMedia(TOUCH_DEVICE_QUERY).matches ? 'hideWithTap' : 'hideWithKey';
  }
}
