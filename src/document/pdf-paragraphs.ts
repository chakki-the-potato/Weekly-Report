export interface PdfTextPiece {
  readonly text: string;
  readonly endsLine: boolean;
  readonly y: number;
  readonly height: number;
}

const PARAGRAPH_GAP_RATIO = 1.6;
const SPACES = /\s+/g;

interface Line {
  readonly text: string;
  readonly y: number;
  readonly height: number;
}

function splitLines(pieces: readonly PdfTextPiece[]): Line[] {
  const lines: Line[] = [];
  let text = '';
  let y = 0;
  let height = 0;
  let started = false;
  for (const piece of pieces) {
    if (!started && piece.text.trim() !== '') {
      y = piece.y;
      started = true;
    }
    text += piece.text;
    height = Math.max(height, piece.height);
    if (piece.endsLine) {
      lines.push({ text, y, height });
      text = '';
      height = 0;
      started = false;
    }
  }
  lines.push({ text, y, height });
  return lines
    .map((line: Line): Line => ({ ...line, text: line.text.replace(SPACES, ' ').trim() }))
    .filter((line: Line) => line.text !== '');
}

/**
 * Joins the visual lines of one PDF page into paragraphs. A new paragraph starts where the
 * vertical gap to the previous line is clearly larger than a line height.
 */
export function pdfParagraphs(pieces: readonly PdfTextPiece[]): string[] {
  const paragraphs: string[] = [];
  let current: string[] = [];
  let previous: Line | null = null;
  for (const line of splitLines(pieces)) {
    const lineHeight = Math.max(line.height, previous?.height ?? 0);
    const gap = previous === null ? 0 : Math.abs(previous.y - line.y);
    if (previous !== null && lineHeight > 0 && gap > lineHeight * PARAGRAPH_GAP_RATIO) {
      paragraphs.push(current.join(' '));
      current = [];
    }
    current.push(line.text);
    previous = line;
  }
  if (current.length > 0) {
    paragraphs.push(current.join(' '));
  }
  return paragraphs;
}
