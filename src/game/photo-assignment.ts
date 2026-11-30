const PHOTO_LEVEL_SPAN = 11;

export function assignPhotos(photoCount: number, random: () => number): Map<number, number> {
  const span = Math.max(PHOTO_LEVEL_SPAN, photoCount);
  const levels: number[] = Array.from({ length: span }, (_: unknown, index: number) => index + 1);
  for (let index = levels.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const held = levels[index];
    levels[index] = levels[swapIndex];
    levels[swapIndex] = held;
  }
  const assignment = new Map<number, number>();
  for (let photoIndex = 0; photoIndex < photoCount; photoIndex += 1) {
    assignment.set(levels[photoIndex], photoIndex);
  }
  return assignment;
}
