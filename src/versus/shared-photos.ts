import { assignPhotos } from '../game/photo-assignment';
import { MAX_PLAYER_PHOTOS, type PlayerInfo, type Seat } from './protocol';
import { mulberry32 } from './seeded-random';

const SEAT_ORDER: readonly Seat[] = [0, 1];

export function sharedPhotoPool(players: readonly PlayerInfo[]): string[] {
  const photosOf = (seat: Seat): readonly string[] =>
    players.find((player: PlayerInfo) => player.seat === seat)?.photos ?? [];
  const pool: string[] = [];
  for (let index = 0; index < MAX_PLAYER_PHOTOS; index += 1) {
    for (const seat of SEAT_ORDER) {
      const photo = photosOf(seat)[index];
      if (photo !== undefined) {
        pool.push(photo);
      }
    }
  }
  return pool;
}

export function sharedAssignment(poolLength: number, seed: number): Map<number, number> {
  return assignPhotos(poolLength, mulberry32(seed));
}
