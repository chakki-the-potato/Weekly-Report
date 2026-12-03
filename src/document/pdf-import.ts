import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { pdfParagraphs, type PdfTextPiece } from './pdf-paragraphs';

const Y_INDEX = 5;
const CMAP_URL = '/pdfjs-cmaps/';

function toPiece(item: TextItem): PdfTextPiece {
  return { text: item.str, endsLine: item.hasEOL, y: Number(item.transform[Y_INDEX]), height: item.height };
}

/** Reads the text of every page of a PDF and returns it as paragraph HTML. Returns '' when the PDF has no text. */
export async function pdfToHtml(data: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const loadingTask = pdfjs.getDocument({ data, cMapUrl: CMAP_URL, cMapPacked: true });
  const pdf = await loadingTask.promise;
  const container = document.createElement('div');
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const pieces = content.items
        .filter((item): item is TextItem => 'str' in item)
        .map((item: TextItem) => toPiece(item));
      for (const text of pdfParagraphs(pieces)) {
        const paragraph = document.createElement('p');
        paragraph.textContent = text;
        container.append(paragraph);
      }
    }
  } finally {
    await loadingTask.destroy();
  }
  return container.innerHTML;
}
