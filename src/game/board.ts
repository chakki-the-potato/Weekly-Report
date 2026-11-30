export interface Bounds {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const BOARD: Bounds = { width: 480, height: 640 };
export const SLOT_COUNT = 3;
export const SLOT_Y = 66;
export const QUEUE_ZONE_BOTTOM = 136;

const FIRST_SLOT_RATIO = 0.225;
const SLOT_GAP_RATIO = 0.275;

export function slotAnchor(slot: number, bounds: Bounds): Point {
  return {
    x: bounds.width * (FIRST_SLOT_RATIO + SLOT_GAP_RATIO * slot),
    y: SLOT_Y,
  };
}
