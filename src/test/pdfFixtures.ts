/**
 * Builds a genuine, spec-compliant PDF 1.4 File with one or more pages
 * and real Helvetica text streams for non-mocked PDF.js integration tests.
 */
export interface TestPdfPageSpec {
  lines: Array<{ text: string; x?: number; y?: number; fontSize?: number }>;
}

function escapePdfString(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('(', '\\(')
    .replaceAll(')', '\\)');
}

function buildPdfBytes(objects: string[]): Uint8Array {
  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return new TextEncoder().encode(body);
}

export function createRealPdfFile(
  pages: TestPdfPageSpec[],
  name = 'test-document.pdf',
): File {
  // Object 1: Catalog, Object 2: Pages, Object 3: Font
  // Then for each page i: Page object (4 + 2*i) and Content stream (5 + 2*i)
  const pageRefs: string[] = [];
  const objects: string[] = ['', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];

  pages.forEach((page, index) => {
    const pageObjNum = 4 + index * 2;
    const contentObjNum = 5 + index * 2;
    pageRefs.push(`${pageObjNum} 0 R`);

    const streamOps = page.lines
      .map((line) => {
        const x = line.x ?? 72;
        const y = line.y ?? 720;
        const fontSize = line.fontSize ?? 12;
        return `BT /F1 ${fontSize} Tf ${x} ${y} Td (${escapePdfString(line.text)}) Tj ET`;
      })
      .join('\n');

    const pageObj = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >>`;
    const contentObj = `<< /Length ${streamOps.length} >>\nstream\n${streamOps}\nendstream`;

    objects.push(pageObj, contentObj);
  });

  objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pages.length} >>`;

  const bytes = buildPdfBytes(objects);
  return new File([new Uint8Array(bytes)], name, {
    type: 'application/pdf',
    lastModified: 1730000000000,
  });
}

export function createEncryptedTestPdfFile(name = 'locked.pdf'): File {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [4 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>',
    '<< /Filter /Standard /V 1 /R 2 /O (ownerhash000000000000000000000000) /U (userhash0000000000000000000000000) /P -4 >>',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(body.length);
    body += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 5 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new File([new TextEncoder().encode(body)], name, {
    type: 'application/pdf',
    lastModified: 1730000000000,
  });
}

