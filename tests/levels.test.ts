import { describe, expect, it } from 'vitest';
import {
  QUEUE_MAX_LEVEL,
  formatValue,
  pickQueueLevel,
  radiusOf,
  valueOf,
} from '../src/game/levels';

describe('levels', () => {
  it('doubles the value on every level without an upper limit', () => {
    expect(valueOf(1)).toBe(2);
    expect(valueOf(11)).toBe(2048);
    expect(valueOf(20)).toBe(1048576);
  });

  it('grows the radius with the level and stops at the cap', () => {
    expect(radiusOf(2)).toBeGreaterThan(radiusOf(1));
    expect(radiusOf(40)).toBe(radiusOf(60));
  });

  it('shortens large values so they fit inside a blob', () => {
    expect(formatValue(8192)).toBe('8192');
    expect(formatValue(16384)).toBe('16.4K');
    expect(formatValue(131072)).toBe('131K');
    expect(formatValue(1048576)).toBe('1M');
  });

  it('only queues small levels', () => {
    expect(pickQueueLevel(() => 0)).toBe(1);
    expect(pickQueueLevel(() => 0.9999)).toBe(QUEUE_MAX_LEVEL);
  });
});
