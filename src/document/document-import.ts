import type { DocumentKind, StoredDocument } from './document-store';
import { sanitizeHtml } from './sanitize-html';

export type DocumentFileProblem = 'unsupported' | 'unreadable' | 'noText';

export class DocumentFileError extends Error {
  constructor(
    readonly fileName: string,
    readonly problem: DocumentFileProblem,
    options?: ErrorOptions,
  ) {
    super(`Cannot open "${fileName}" as a document (${problem}).`, options);
    this.name = 'DocumentFileError';
  }
}

const EXTENSION_KINDS: Readonly<Record<string, DocumentKind>> = { docx: 'docx', pdf: 'pdf' };

function kindOf(file: File): DocumentKind | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_KINDS[extension] ?? null;
}

async function convert(kind: DocumentKind, data: ArrayBuffer): Promise<string> {
  if (kind === 'docx') {
    const { docxToHtml } = await import('./docx-import');
    return docxToHtml(data);
  }
  const { pdfToHtml } = await import('./pdf-import');
  return pdfToHtml(data);
}

function cleanHtml(html: string): string {
  const container = document.createElement('div');
  container.append(sanitizeHtml(html));
  return container.textContent?.trim() === '' && container.querySelector('img') === null ? '' : container.innerHTML;
}

/** Reads a Word (.docx) or PDF file in the browser and returns its cleaned HTML. Nothing is uploaded. */
export async function importDocument(file: File): Promise<StoredDocument> {
  const kind = kindOf(file);
  if (kind === null) {
    throw new DocumentFileError(file.name, 'unsupported');
  }
  let html: string;
  try {
    html = await convert(kind, await file.arrayBuffer());
  } catch (error) {
    if (error instanceof Error) {
      console.warn('문서 파일을 읽지 못했습니다.', { file: file.name, kind, reason: error.message });
      throw new DocumentFileError(file.name, 'unreadable', { cause: error });
    }
    throw error;
  }
  const cleaned = cleanHtml(html);
  if (cleaned === '') {
    throw new DocumentFileError(file.name, 'noText');
  }
  return { fileName: file.name, kind, html: cleaned };
}
