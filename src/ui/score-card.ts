import { rankNameKey, rankOf } from '../game/rank';
import { formatNumber, t } from '../i18n/i18n';
import { paintPiece } from '../render/piece-painter';

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const APPBAR_HEIGHT = 84;
const SIDE_PAD = 48;
const PAGE_X = 150;
const PAGE_Y = 124;
const PAGE_WIDTH = CARD_WIDTH - PAGE_X * 2;
const TITLE_Y = 196;
const TABLE_X = 230;
const TABLE_Y = 248;
const TABLE_WIDTH = CARD_WIDTH - TABLE_X * 2;
const LABEL_WIDTH = 240;
const ROW_HEIGHT = 84;
const CELL_PAD = 32;
const TABLE_ROWS = 2;
const TABLE_LINE_WIDTH = 2;
const TABLE_BOTTOM = TABLE_Y + ROW_HEIGHT * TABLE_ROWS + TABLE_LINE_WIDTH / 2;
const FOOTER_Y = 590;
const FOOTER_FONT_SIZE = 30;
const FOOTER_TOP = FOOTER_Y - FOOTER_FONT_SIZE / 2;
const DEFAULT_PIECE_LEVELS = 8;
const PHOTO_DIAMETER = 84;
const PHOTO_GAP = 20;
const PHOTO_RING_WIDTH = 3;
const PHOTO_CLEARANCE = 10;
const PHOTO_ROW_DIAMETER = Math.min(
  PHOTO_DIAMETER,
  FOOTER_TOP - TABLE_BOTTOM - PHOTO_CLEARANCE * 2 - PHOTO_RING_WIDTH * 2,
);
const PHOTO_ROW_CENTER_Y = (TABLE_BOTTOM + FOOTER_TOP) / 2;
const SITE_LABEL = 'weekmemo.com';
const PNG_TYPE = 'image/png';

interface CardPalette {
  readonly ground: string;
  readonly surface: string;
  readonly line: string;
  readonly ink: string;
  readonly muted: string;
  readonly shell: string;
  readonly shellInk: string;
  readonly accentSoft: string;
  readonly accent: string;
}

function readPalette(): CardPalette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string): string => style.getPropertyValue(name).trim();
  return {
    ground: read('--ground'),
    surface: read('--surface'),
    line: read('--line'),
    ink: read('--ink'),
    muted: read('--muted'),
    shell: read('--shell'),
    shellInk: read('--shell-ink'),
    accentSoft: read('--accent-soft'),
    accent: read('--accent'),
  };
}

function font(weight: number, size: number, family: string): string {
  return `${weight} ${size}px ${family}`;
}

function drawRow(
  context: CanvasRenderingContext2D,
  palette: CardPalette,
  family: string,
  top: number,
  label: string,
  value: string,
): void {
  const middle = top + ROW_HEIGHT / 2;
  context.fillStyle = palette.accentSoft;
  context.fillRect(TABLE_X, top, LABEL_WIDTH, ROW_HEIGHT);
  context.strokeStyle = palette.line;
  context.lineWidth = TABLE_LINE_WIDTH;
  context.strokeRect(TABLE_X, top, TABLE_WIDTH, ROW_HEIGHT);
  context.beginPath();
  context.moveTo(TABLE_X + LABEL_WIDTH, top);
  context.lineTo(TABLE_X + LABEL_WIDTH, top + ROW_HEIGHT);
  context.stroke();
  context.textAlign = 'left';
  context.fillStyle = palette.muted;
  context.font = font(600, 30, family);
  context.fillText(label, TABLE_X + CELL_PAD, middle);
  context.fillStyle = palette.ink;
  context.font = font(700, 44, family);
  context.fillText(value, TABLE_X + LABEL_WIDTH + CELL_PAD, middle);
}

type RowItemPainter = (centerX: number, radius: number) => void;

function drawRing(context: CanvasRenderingContext2D, palette: CardPalette, centerX: number, radius: number): void {
  context.beginPath();
  context.arc(centerX, PHOTO_ROW_CENTER_Y, radius + PHOTO_RING_WIDTH / 2, 0, Math.PI * 2);
  context.strokeStyle = palette.line;
  context.lineWidth = PHOTO_RING_WIDTH;
  context.stroke();
}

function photoPainter(
  context: CanvasRenderingContext2D,
  palette: CardPalette,
  photo: HTMLImageElement,
): RowItemPainter {
  return (centerX: number, radius: number): void => {
    const side = Math.min(photo.naturalWidth, photo.naturalHeight);
    context.save();
    context.beginPath();
    context.arc(centerX, PHOTO_ROW_CENTER_Y, radius, 0, Math.PI * 2);
    context.clip();
    context.drawImage(
      photo,
      (photo.naturalWidth - side) / 2,
      (photo.naturalHeight - side) / 2,
      side,
      side,
      centerX - radius,
      PHOTO_ROW_CENTER_Y - radius,
      PHOTO_ROW_DIAMETER,
      PHOTO_ROW_DIAMETER,
    );
    context.restore();
    drawRing(context, palette, centerX, radius);
  };
}

function piecePainter(context: CanvasRenderingContext2D, palette: CardPalette, level: number): RowItemPainter {
  return (centerX: number, radius: number): void => {
    paintPiece(
      context,
      {
        level,
        x: centerX,
        y: PHOTO_ROW_CENTER_Y,
        radius,
        topY: PHOTO_ROW_CENTER_Y - radius,
        image: null,
        selected: false,
        showBadge: false,
      },
      () => {
        context.beginPath();
        context.arc(centerX, PHOTO_ROW_CENTER_Y, radius, 0, Math.PI * 2);
      },
    );
    drawRing(context, palette, centerX, radius);
  };
}

function rowStep(count: number, outer: number): number {
  if (count <= 1) {
    return 0;
  }
  return Math.min(outer + PHOTO_GAP, (TABLE_WIDTH - outer) / (count - 1));
}

function drawPhotoRow(
  context: CanvasRenderingContext2D,
  palette: CardPalette,
  photos: readonly HTMLImageElement[],
): void {
  const painters: readonly RowItemPainter[] =
    photos.length > 0
      ? photos.map((photo: HTMLImageElement) => photoPainter(context, palette, photo))
      : Array.from({ length: DEFAULT_PIECE_LEVELS }, (_: unknown, index: number) =>
          piecePainter(context, palette, index + 1),
        );
  const outer = PHOTO_ROW_DIAMETER + PHOTO_RING_WIDTH * 2;
  const step = rowStep(painters.length, outer);
  const firstCenterX = CARD_WIDTH / 2 - (step * (painters.length - 1)) / 2;
  painters.forEach((paint: RowItemPainter, index: number) => {
    paint(firstCenterX + index * step, PHOTO_ROW_DIAMETER / 2);
  });
}

function drawCard(context: CanvasRenderingContext2D, score: number, photos: readonly HTMLImageElement[]): void {
  const palette = readPalette();
  const family = getComputedStyle(document.body).fontFamily;
  context.textBaseline = 'middle';

  context.fillStyle = palette.ground;
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  context.fillStyle = palette.shell;
  context.fillRect(0, 0, CARD_WIDTH, APPBAR_HEIGHT);
  context.fillStyle = palette.shellInk;
  context.font = font(600, 34, family);
  context.textAlign = 'left';
  context.fillText(t('defaultName'), SIDE_PAD, APPBAR_HEIGHT / 2);

  context.fillStyle = palette.surface;
  context.fillRect(PAGE_X, PAGE_Y, PAGE_WIDTH, CARD_HEIGHT - PAGE_Y);
  context.strokeStyle = palette.line;
  context.lineWidth = 2;
  context.strokeRect(PAGE_X, PAGE_Y, PAGE_WIDTH, CARD_HEIGHT - PAGE_Y + 2);

  context.fillStyle = palette.ink;
  context.font = font(700, 52, family);
  context.textAlign = 'center';
  context.fillText(t('scoreCardTitle'), CARD_WIDTH / 2, TITLE_Y);

  drawRow(context, palette, family, TABLE_Y, t('scoreLabel'), formatNumber(score));
  drawRow(
    context,
    palette,
    family,
    TABLE_Y + ROW_HEIGHT,
    t('scoreCardRankLabel'),
    t(rankNameKey(rankOf(score))),
  );

  drawPhotoRow(context, palette, photos);

  context.fillStyle = palette.accent;
  context.font = font(700, FOOTER_FONT_SIZE, family);
  context.textAlign = 'center';
  context.fillText(SITE_LABEL, CARD_WIDTH / 2, FOOTER_Y);
}

export function renderScoreCard(score: number, photos: readonly HTMLImageElement[]): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext('2d');
  if (context === null) {
    return Promise.reject(new Error('Score card canvas has no 2D context. The browser may have disabled canvas.'));
  }
  drawCard(context, score, photos);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob: Blob | null) => {
      if (blob === null) {
        reject(new Error(`Score card PNG encoding failed for score ${score}. The canvas may be too large or tainted.`));
        return;
      }
      resolve(blob);
    }, PNG_TYPE);
  });
}
