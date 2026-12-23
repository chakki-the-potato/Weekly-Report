const PHOTO_SALT = 0x5bd1e995;

export function createRunSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function photoSeed(runSeed: number): number {
  return (runSeed ^ PHOTO_SALT) >>> 0;
}
