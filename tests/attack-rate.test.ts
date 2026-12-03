import { describe, expect, it } from 'vitest';
import { ATTACK_RATE, attackChanceAt } from '../src/game/attack-rate';

describe('attackChanceAt', () => {
  it('starts at the base rate', () => {
    expect(attackChanceAt(0)).toBeCloseTo(ATTACK_RATE.start);
    expect(attackChanceAt(59)).toBeCloseTo(ATTACK_RATE.start);
  });

  it('rises by one step each minute', () => {
    expect(attackChanceAt(60)).toBeCloseTo(0.15);
    expect(attackChanceAt(120)).toBeCloseTo(0.2);
  });

  it('never exceeds the cap', () => {
    expect(attackChanceAt(600)).toBe(ATTACK_RATE.max);
  });
});
