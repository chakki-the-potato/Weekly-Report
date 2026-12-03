export const ATTACK_RATE = { start: 0.1, stepPerMinute: 0.05, max: 0.25 };

const SECONDS_PER_MINUTE = 60;

export function attackChanceAt(elapsedSeconds: number): number {
  const minutes = Math.floor(elapsedSeconds / SECONDS_PER_MINUTE);
  return Math.min(ATTACK_RATE.max, ATTACK_RATE.start + minutes * ATTACK_RATE.stepPerMinute);
}
