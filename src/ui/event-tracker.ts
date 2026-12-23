export type TrackedEvent =
  | 'game_start'
  | 'first_drop'
  | 'first_merge'
  | 'hide'
  | 'rank_up'
  | 'run_resume'
  | 'game_over'
  | 'share_open'
  | 'share'
  | 'challenge_visit'
  | 'challenge_result'
  | 'ranking_open'
  | 'score_submit';
export type ShareMethod = 'sheet' | 'copy' | 'x' | 'threads' | 'save';
export type EventParams = Readonly<Record<string, string>>;

declare global {
  interface Window {
    gtag?: (command: 'event', name: TrackedEvent, params: EventParams) => void;
  }
}

export function trackEvent(name: TrackedEvent, params: EventParams = {}): void {
  window.gtag?.('event', name, params);
}

export function trackShare(method: ShareMethod): void {
  trackEvent('share', { method });
}
