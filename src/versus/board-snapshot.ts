import type { BlobSeed } from '../game/blob';
import type { GameSnapshot } from '../game/game';

const FIELDS_PER_BLOB = 5;
const JUNK_FLAG = 1;
const ATTACK_FLAG = 2;
const HELD_FLAG = 4;

export function encodeBoard(snapshot: GameSnapshot): number[] {
  const board: number[] = [snapshot.blobs.length];
  for (const blob of snapshot.blobs) {
    const flags =
      (blob.kind === 'junk' ? JUNK_FLAG : 0) |
      (blob.attack === true ? ATTACK_FLAG : 0) |
      (blob.mode === 'held' ? HELD_FLAG : 0);
    board.push(blob.id, blob.level, Math.round(blob.x), Math.round(blob.y), flags);
  }
  return board;
}

export function decodeBoard(board: readonly number[]): BlobSeed[] | null {
  const count = board[0];
  if (!Number.isInteger(count) || count < 0 || board.length !== 1 + count * FIELDS_PER_BLOB) {
    return null;
  }
  const seeds: BlobSeed[] = [];
  for (let index = 0; index < count; index += 1) {
    const offset = 1 + index * FIELDS_PER_BLOB;
    const id = board[offset];
    const level = board[offset + 1];
    const flags = board[offset + 4];
    if (!Number.isInteger(id) || !Number.isInteger(level) || level < 1 || !Number.isInteger(flags)) {
      return null;
    }
    seeds.push({
      id,
      level,
      x: board[offset + 2],
      y: board[offset + 3],
      mode: (flags & HELD_FLAG) !== 0 ? 'held' : 'free',
      slot: null,
      kind: (flags & JUNK_FLAG) !== 0 ? 'junk' : 'fruit',
      attack: (flags & ATTACK_FLAG) !== 0,
    });
  }
  return seeds;
}

export function sameBoard(first: readonly number[], second: readonly number[]): boolean {
  return first.length === second.length && first.every((value: number, index: number) => value === second[index]);
}
