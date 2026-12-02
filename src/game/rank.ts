import type { MessageKey } from '../i18n/messages';

export type RankKey =
  | 'intern'
  | 'staff'
  | 'seniorStaff'
  | 'manager'
  | 'seniorManager'
  | 'director'
  | 'vicePresident'
  | 'ceo';

export interface Rank {
  readonly key: RankKey;
  readonly minScore: number;
}

const RANKS: readonly Rank[] = [
  { key: 'intern', minScore: 0 },
  { key: 'staff', minScore: 10000 },
  { key: 'seniorStaff', minScore: 25000 },
  { key: 'manager', minScore: 50000 },
  { key: 'seniorManager', minScore: 100000 },
  { key: 'director', minScore: 200000 },
  { key: 'vicePresident', minScore: 400000 },
  { key: 'ceo', minScore: 800000 },
];

const RANK_NAME_KEYS: Readonly<Record<RankKey, MessageKey>> = {
  intern: 'rankIntern',
  staff: 'rankStaff',
  seniorStaff: 'rankSeniorStaff',
  manager: 'rankManager',
  seniorManager: 'rankSeniorManager',
  director: 'rankDirector',
  vicePresident: 'rankVicePresident',
  ceo: 'rankCeo',
};

function rankIndexOf(score: number): number {
  let index = 0;
  while (index + 1 < RANKS.length && score >= RANKS[index + 1].minScore) {
    index += 1;
  }
  return index;
}

export function rankOf(score: number): Rank {
  return RANKS[rankIndexOf(score)];
}

export function nextRankOf(score: number): Rank | null {
  return RANKS[rankIndexOf(score) + 1] ?? null;
}

export function rankNameKey(rank: Rank): MessageKey {
  return RANK_NAME_KEYS[rank.key];
}
