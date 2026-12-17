import '@testing-library/jest-dom/vitest';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';

if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
}

GlobalWorkerOptions.workerSrc = pathToFileURL(
  path.resolve(process.cwd(), 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'),
).href;
