import { describe, expect, it } from 'vitest';
import { parseStoredDocument } from '../src/document/document-store';

describe('parseStoredDocument', () => {
  it('reads a saved document', () => {
    const stored = { fileName: '보고서.docx', kind: 'docx', html: '<p>hi</p>' };
    expect(parseStoredDocument(stored)).toEqual(stored);
  });

  it('rejects unknown kinds and missing fields', () => {
    expect(parseStoredDocument({ fileName: 'a.pptx', kind: 'pptx', html: '' })).toBeNull();
    expect(parseStoredDocument({ fileName: 'a.pdf', kind: 'pdf' })).toBeNull();
    expect(parseStoredDocument(null)).toBeNull();
  });
});
