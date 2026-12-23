import { trackEvent } from './event-tracker';

const MILLISECONDS = 1000;

export class RunFunnel {
  private startedAt = 0;
  private hasDropped = false;
  private hasMerged = false;

  begin(isResumed: boolean): void {
    this.startedAt = performance.now();
    this.hasDropped = isResumed;
    this.hasMerged = isResumed;
  }

  dropped(): void {
    if (this.hasDropped) {
      return;
    }
    this.hasDropped = true;
    trackEvent('first_drop', { seconds: this.secondsSinceStart() });
  }

  merged(): void {
    if (this.hasMerged) {
      return;
    }
    this.hasMerged = true;
    trackEvent('first_merge', { seconds: this.secondsSinceStart() });
  }

  private secondsSinceStart(): string {
    return String(Math.round((performance.now() - this.startedAt) / MILLISECONDS));
  }
}
