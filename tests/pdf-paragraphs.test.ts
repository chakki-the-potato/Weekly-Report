import { describe, expect, it } from 'vitest';
import { pdfParagraphs, type PdfTextPiece } from '../src/document/pdf-paragraphs';

function line(text: string, y: number, height = 10): PdfTextPiece {
  return { text, endsLine: true, y, height };
}

describe('pdfParagraphs', () => {
  it('joins wrapped lines that sit close together into one paragraph', () => {
    expect(pdfParagraphs([line('first half of a', 700), line('sentence.', 688)])).toEqual([
      'first half of a sentence.',
    ]);
  });

  it('starts a new paragraph after a wide vertical gap', () => {
    expect(pdfParagraphs([line('Title', 700), line('Body text.', 660)])).toEqual(['Title', 'Body text.']);
  });

  it('joins pieces of one line and drops empty lines and extra spaces', () => {
    const pieces: PdfTextPiece[] = [
      { text: '회의록', endsLine: false, y: 700, height: 10 },
      { text: '  2026', endsLine: true, y: 700, height: 10 },
      line('   ', 688),
    ];
    expect(pdfParagraphs(pieces)).toEqual(['회의록 2026']);
  });

  it('returns nothing for a page without text', () => {
    expect(pdfParagraphs([])).toEqual([]);
  });
});
