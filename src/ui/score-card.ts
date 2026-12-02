import { rankNameKey, rankOf } from '../game/rank';
import { formatNumber, t } from '../i18n/i18n';

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const APPBAR_HEIGHT = 84;
const SIDE_PAD = 48;
const PAGE_X = 150;
const PAGE_Y = 124;
const PAGE_WIDTH = CARD_WIDTH - PAGE_X * 2;
const TITLE_Y = 222;
const TABLE_X = 230;
const TABLE_Y = 284;
const TABLE_WIDTH = CARD_WIDTH - TABLE_X * 2;
const LABEL_WIDTH = 240;
const ROW_HEIGHT = 92;
const CELL_PAD = 32;
const FOOTER_Y = 584;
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
  context.lineWidth = 2;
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

function drawCard(context: CanvasRenderingContext2D, score: number): void {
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

  context.fillStyle = palette.accent;
  context.font = font(700, 30, family);
  context.textAlign = 'center';
  context.fillText(SITE_LABEL, CARD_WIDTH / 2, FOOTER_Y);
}

export function renderScoreCard(score: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const context = canvas.getContext('2d');
  if (context === null) {
    return Promise.reject(new Error('Score card canvas has no 2D context. The browser may have disabled canvas.'));
  }
  drawCard(context, score);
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
