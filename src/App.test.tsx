import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { createRealPdfFile } from './test/pdfFixtures';

function makeMockCanvasContext(): CanvasRenderingContext2D {
  const base: Record<string, unknown> = {
    canvas: document.createElement('canvas'),
    measureText: vi.fn(() => ({ width: 20 })),
    createImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })),
    getTransform: vi.fn(() => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createPattern: vi.fn(() => ({})),
  };

  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) {
        return target[prop as string];
      }
      const stub = vi.fn();
      target[prop as string] = stub;
      return stub;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe('Voxire App — Milestone 2 (PDF.js Rendering & Extraction)', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() =>
      makeMockCanvasContext(),
    );
  });

  it('renders VOXIRE hero, viewer landmark, and audio player landmark', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'VOXIRE' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'PDF Document Viewer' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Voxire Audio Player' })).toBeInTheDocument();
    expect(screen.getByText('No PDF loaded')).toBeInTheDocument();
  });

  it('renders Desert Dusk hero and upload section copy before upload', () => {
    render(<App />);

    expect(screen.getByRole('region', { name: 'VOXIRE Introduction' })).toBeInTheDocument();
    expect(screen.getByText('Your documents, now have a voice.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Turn your PDFs into an effortless listening experience. Read less. Listen more. Understand better.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bring your PDF to life.' })).toBeInTheDocument();
    expect(
      screen.getByText('Drop your document here or browse your device.'),
    ).toBeInTheDocument();
  });

  it('shows an error alert when an invalid non-PDF file or 0-byte PDF is uploaded', async () => {
    render(<App />);
    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;

    const badFile = new File(['plain text'], 'readme.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [badFile] } });
    const typeAlert = await screen.findByRole('alert');
    expect(typeAlert).toHaveTextContent('readme.txt');

    const emptyPdf = new File([], 'blank.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [emptyPdf] } });
    const emptyAlert = await screen.findByRole('alert');
    expect(emptyAlert).toHaveTextContent('empty (0 bytes)');
  });

  it('rejects a renamed non-PDF file missing the %PDF- header signature', async () => {
    render(<App />);
    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    const fakePdf = new File(['<html>Not a PDF</html>'], 'spoofed.pdf', {
      type: 'application/pdf',
    });

    fireEvent.change(input, { target: { files: [fakePdf] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('valid PDF header (%PDF-)');
    expect(screen.getByText('No PDF loaded')).toBeInTheDocument();
  });

  it('loads a real PDF, renders page 1, extracts text, supports zoom/fit controls, and removes cleanly', async () => {
    const user = userEvent.setup();
    render(<App />);

    const pdf = createRealPdfFile(
      [{ lines: [{ text: 'First page real text content.', x: 72, y: 720 }] }],
      'accessible-handbook.pdf',
    );

    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(input, pdf);

    await waitFor(() => {
      expect(screen.getByText('Loaded: accessible-handbook.pdf')).toBeInTheDocument();
    });

    // Transitions out of landing hero into reader view
    expect(screen.queryByRole('region', { name: 'VOXIRE Introduction' })).not.toBeInTheDocument();
    expect(screen.getByText('PDF Validated')).toBeInTheDocument();

    // Wait for PDF.js page load and text extraction to complete
    const readingPanel = screen.getByLabelText('Extracted text reading panel');
    await waitFor(() => {
      expect(readingPanel).toHaveTextContent('First page real text content.');
    });

    // Canvas is present for page 1 of 1
    expect(screen.getByLabelText('Rendered PDF page 1 of 1')).toBeInTheDocument();

    // Single-page boundary checks: both Previous and Next page are disabled
    const navGroup = screen.getByRole('group', { name: 'Page navigation' });
    expect(within(navGroup).getByText('1 / 1')).toBeInTheDocument();
    expect(within(navGroup).getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(within(navGroup).getByRole('button', { name: 'Next page' })).toBeDisabled();

    // Zoom controls & Fit to width
    const zoomGroup = screen.getByRole('group', { name: 'Zoom controls' });
    expect(within(zoomGroup).getByText('100%')).toBeInTheDocument();
    await user.click(within(zoomGroup).getByRole('button', { name: 'Zoom in' }));
    expect(within(zoomGroup).getByText('115%')).toBeInTheDocument();
    await user.click(within(zoomGroup).getByRole('button', { name: 'Zoom out' }));
    expect(within(zoomGroup).getByText('100%')).toBeInTheDocument();

    const fitButton = within(zoomGroup).getByRole('button', { name: 'Fit to width' });
    await user.click(fitButton);
    expect(fitButton).toHaveAttribute('aria-pressed', 'true');

    // Speech playback controls stay disabled until Milestone 3
    expect(screen.getByRole('button', { name: 'Play reading' })).toBeDisabled();

    // Remove PDF resets to landing state
    await user.click(screen.getByRole('button', { name: 'Remove PDF' }));
    expect(screen.getByText('No PDF loaded')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'VOXIRE Introduction' })).toBeInTheDocument();
  });

  it('supports multi-page navigation with previous/next boundary states and document replacement', async () => {
    const user = userEvent.setup();
    render(<App />);

    const multiPagePdf = createRealPdfFile(
      [
        { lines: [{ text: 'Alpha page one.', x: 72, y: 720 }] },
        { lines: [{ text: 'Beta page two.', x: 72, y: 720 }] },
      ],
      'two-pager.pdf',
    );

    const dropzone = screen.getByRole('button', {
      name: 'Upload a PDF file by clicking or dragging and dropping',
    });
    fireEvent.drop(dropzone, { dataTransfer: { files: [multiPagePdf] } });

    const navGroup = await screen.findByRole('group', { name: 'Page navigation' });
    await waitFor(() => {
      expect(within(navGroup).getByText('1 / 2')).toBeInTheDocument();
    });

    const prevBtn = within(navGroup).getByRole('button', { name: 'Previous page' });
    const nextBtn = within(navGroup).getByRole('button', { name: 'Next page' });

    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();

    // Navigate to page 2
    await user.click(nextBtn);
    expect(within(navGroup).getByText('2 / 2')).toBeInTheDocument();
    expect(prevBtn).toBeEnabled();
    expect(nextBtn).toBeDisabled();
    expect(screen.getByLabelText('Rendered PDF page 2 of 2')).toBeInTheDocument();

    // Navigate back to page 1
    await user.click(prevBtn);
    expect(within(navGroup).getByText('1 / 2')).toBeInTheDocument();
    expect(prevBtn).toBeDisabled();

    // Replace document cleanly with a new single-page PDF
    const replacementPdf = createRealPdfFile(
      [{ lines: [{ text: 'Replacement document text.', x: 72, y: 720 }] }],
      'replacement.pdf',
    );
    const replaceInput = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(replaceInput, replacementPdf);

    await waitFor(() => {
      expect(screen.getByText('Loaded: replacement.pdf')).toBeInTheDocument();
    });

    const readingPanel = screen.getByLabelText('Extracted text reading panel');
    await waitFor(() => {
      expect(readingPanel).toHaveTextContent('Replacement document text.');
    });
    expect(readingPanel).not.toHaveTextContent('Alpha page one.');
  });

  it('clearly flags scanned/image-only PDFs as requiring OCR without faking extracted text', async () => {
    const user = userEvent.setup();
    render(<App />);

    const scannedPdf = createRealPdfFile([{ lines: [] }], 'scanned-scan.pdf');
    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(input, scannedPdf);

    await waitFor(() => {
      expect(
        screen.getByText('OCR Required — No Selectable Text Found'),
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Rendered PDF page 1 of 1')).toBeInTheDocument();
  });

  it('displays a clear error message in viewer and reading panel when a PDF is corrupted', async () => {
    const user = userEvent.setup();
    render(<App />);

    const corruptedPdf = new File(['%PDF-1.7\n%%CORRUPT%%'], 'corrupted.pdf', {
      type: 'application/pdf',
    });
    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(input, corruptedPdf);

    await waitFor(() => {
      expect(screen.getByText('Could not open PDF document')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Extracted text reading panel')).toHaveTextContent(
      'corrupted',
    );
  });

  it('updates selected playback speed radio option', async () => {
    const user = userEvent.setup();
    render(<App />);

    const speed15 = screen.getByRole('radio', { name: '1.5x' });
    expect(speed15).toHaveAttribute('aria-checked', 'false');

    await user.click(speed15);
    expect(speed15).toHaveAttribute('aria-checked', 'true');
  });
});
