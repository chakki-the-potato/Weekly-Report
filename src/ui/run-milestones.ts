import { rankNameKey, rankOf, type RankKey } from '../game/rank';
import { formatNumber, t } from '../i18n/i18n';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';
import { Toast } from './toast';

const NOTICE_MS = 2400;

export class RunMilestones {
  private readonly toast: Toast = new Toast(requireElement('game-toast', HTMLDivElement));
  private rank: RankKey = 'intern';
  private target: number | null = null;

  begin(score: number, target: number | null): void {
    this.toast.hide();
    this.rank = rankOf(score).key;
    this.target = target !== null && score <= target ? target : null;
  }

  scored(score: number): void {
    const rank = rankOf(score);
    if (rank.key !== this.rank) {
      this.rank = rank.key;
      this.toast.show(t('promoted', { rank: t(rankNameKey(rank)) }), NOTICE_MS);
      trackEvent('rank_up', { rank: rank.key });
    }
    if (this.target !== null && score > this.target) {
      this.toast.show(t('challengePassed', { score: formatNumber(this.target) }), NOTICE_MS);
      this.target = null;
    }
  }

  stop(): void {
    this.toast.hide();
  }
}
