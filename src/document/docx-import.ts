/** Converts a Word (.docx) file to HTML with mammoth. Images stay inline as data URLs. */
export async function docxToHtml(data: ArrayBuffer): Promise<string> {
  const mammoth = await import('mammoth');
  const result = await mammoth.convertToHtml({ arrayBuffer: data });
  return result.value;
}
