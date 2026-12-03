import type { Seat } from './protocol';

const UINT32_RANGE = 4294967296;
const MULBERRY_INCREMENT = 0x6d2b79f5;
const SEAT_SALT: readonly [number, number] = [0x9e3779b9, 0x85ebca6b];

export class SeededRandom {
  private current: number;

  constructor(seed: number) {
    this.current = seed >>> 0;
  }

  get state(): number {
    return this.current;
  }

  set state(value: number) {
    this.current = value >>> 0;
  }

  next(): number {
    this.current = (this.current + MULBERRY_INCREMENT) >>> 0;
    let value = this.current;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / UINT32_RANGE;
  }
}

export function mulberry32(seed: number): () => number {
  const random = new SeededRandom(seed);
  return (): number => random.next();
}

export function seatSeed(roomSeed: number, seat: Seat): number {
  return (roomSeed ^ SEAT_SALT[seat]) >>> 0;
}
