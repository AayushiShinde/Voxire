import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

interface MockUtteranceRecord {
  text: string;
  rate: number;
  lang: string;
  voice: SpeechSynthesisVoice | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onpause: (() => void) | null;
  onresume: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
}

function setupMockSpeechSynthesis() {
  const utterances: MockUtteranceRecord[] = [];
  const voices = [
    {
      name: 'Voxire Default',
      lang: 'en-US',
      voiceURI: 'voxire-en-us',
      localService: true,
      default: true,
    } as SpeechSynthesisVoice,
    {
      name: 'Aria British',
      lang: 'en-GB',
      voiceURI: 'aria-en-gb',
      localService: true,
      default: false,
    } as SpeechSynthesisVoice,
  ];

  const synth = {
    speaking: false,
    paused: false,
    pending: false,
    getVoices: vi.fn(() => voices),
    speak: vi.fn((u: MockUtteranceRecord) => {
      synth.speaking = true;
      synth.paused = false;
      utterances.push(u);
      u.onstart?.();
    }),
    cancel: vi.fn(() => {
      synth.speaking = false;
      synth.paused = false;
    }),
    pause: vi.fn(() => {
      synth.paused = true;
    }),
    resume: vi.fn(() => {
      synth.paused = false;
    }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    onvoiceschanged: null,
    dispatchEvent: vi.fn(),
  };

  class MockSpeechSynthesisUtterance {
    text: string;
    rate = 1;
    lang = '';
    voice: SpeechSynthesisVoice | null = null;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onpause: (() => void) | null = null;
    onresume: (() => void) | null = null;
    onerror: ((ev: { error: string }) => void) | null = null;

    constructor(text: string) {
      this.text = text;
    }
  }

  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    writable: true,
    value: synth,
  });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    writable: true,
    value: MockSpeechSynthesisUtterance,
  });

  return { synth, utterances };
}

describe('Voxire App — Full Phase 1 (Milestones 1–5)', () => {
  let speechMock: ReturnType<typeof setupMockSpeechSynthesis>;

  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() =>
      makeMockCanvasContext(),
    );
    speechMock = setupMockSpeechSynthesis();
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

    const readingPanel = screen.getByLabelText('Extracted text reading panel');
    await waitFor(() => {
      expect(readingPanel).toHaveTextContent('First page real text content.');
    });

    expect(screen.getByLabelText('Rendered PDF page 1 of 1')).toBeInTheDocument();

    const navGroup = screen.getByRole('group', { name: 'Page navigation' });
    expect(within(navGroup).getByText('1 / 1')).toBeInTheDocument();
    expect(within(navGroup).getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(within(navGroup).getByRole('button', { name: 'Next page' })).toBeDisabled();

    const zoomGroup = screen.getByRole('group', { name: 'Zoom controls' });
    expect(within(zoomGroup).getByText('100%')).toBeInTheDocument();
    await user.click(within(zoomGroup).getByRole('button', { name: 'Zoom in' }));
    expect(within(zoomGroup).getByText('115%')).toBeInTheDocument();
    await user.click(within(zoomGroup).getByRole('button', { name: 'Zoom out' }));
    expect(within(zoomGroup).getByText('100%')).toBeInTheDocument();

    const fitButton = within(zoomGroup).getByRole('button', { name: 'Fit to width' });
    await user.click(fitButton);
    expect(fitButton).toHaveAttribute('aria-pressed', 'true');

    // Play button is enabled once text is extracted
    expect(screen.getByRole('button', { name: 'Play reading' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Remove PDF' }));
    expect(screen.getByText('No PDF loaded')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'VOXIRE Introduction' })).toBeInTheDocument();
  });

  it('plays, pauses, resumes, switches speed/voice, highlights sentences, and auto-advances pages', async () => {
    const user = userEvent.setup();
    render(<App />);

    const multiPagePdf = createRealPdfFile(
      [
        { lines: [{ text: 'Alpha page one.', x: 72, y: 720 }] },
        { lines: [{ text: 'Beta page two.', x: 72, y: 720 }] },
      ],
      'audiobook-sample.pdf',
    );

    const dropzone = screen.getByRole('button', {
      name: 'Upload a PDF file by clicking or dragging and dropping',
    });
    fireEvent.drop(dropzone, { dataTransfer: { files: [multiPagePdf] } });

    const readingPanel = screen.getByLabelText('Extracted text reading panel');
    await waitFor(() => {
      expect(readingPanel).toHaveTextContent('Beta page two.');
    });

    // Start speaking sentence 0
    await user.click(screen.getByRole('button', { name: 'Play reading' }));
    expect(speechMock.utterances).toHaveLength(1);
    expect(speechMock.utterances[0].text).toBe('Alpha page one.');
    expect(screen.getByRole('button', { name: 'Pause reading' })).toBeInTheDocument();
    expect(
      within(readingPanel).getByRole('button', { name: 'Alpha page one.' }),
    ).toHaveAttribute('aria-current', 'true');

    // Change speed mid-playback -> re-speaks active sentence at 1.5x
    await user.click(screen.getByRole('radio', { name: '1.5x' }));
    expect(speechMock.utterances).toHaveLength(2);
    expect(speechMock.utterances[1].rate).toBe(1.5);

    // Switch browser voice mid-playback -> re-speaks active sentence in Aria British
    const voiceSelect = screen.getByLabelText('Voice') as HTMLSelectElement;
    await user.selectOptions(voiceSelect, 'aria-en-gb');
    expect(speechMock.utterances).toHaveLength(3);
    expect(speechMock.utterances[2].voice?.voiceURI).toBe('aria-en-gb');

    // Pause & Resume
    await user.click(screen.getByRole('button', { name: 'Pause reading' }));
    expect(speechMock.synth.pause).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Resume reading' }));
    expect(speechMock.synth.resume).toHaveBeenCalledTimes(1);

    // Sentence ends -> auto-advances to Page 2 sentence AND updates PDFViewer page to 2 / 2
    act(() => {
      speechMock.utterances[2].onend?.();
    });

    const navGroup = screen.getByRole('group', { name: 'Page navigation' });
    await waitFor(() => {
      expect(within(navGroup).getByText('2 / 2')).toBeInTheDocument();
    });
    expect(
      within(readingPanel).getByRole('button', { name: 'Beta page two.' }),
    ).toHaveAttribute('aria-current', 'true');

    // Stop resets playback and returns to index 0
    await user.click(screen.getByRole('button', { name: 'Stop reading' }));
    expect(speechMock.synth.cancel).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play reading' })).toBeInTheDocument();
  });

  it('supports clicking a sentence in the reading panel and document replacement stops active speech', async () => {
    const user = userEvent.setup();
    render(<App />);

    const multiPagePdf = createRealPdfFile(
      [
        { lines: [{ text: 'First sentence.', x: 72, y: 720 }] },
        { lines: [{ text: 'Second page target.', x: 72, y: 720 }] },
      ],
      'two-pager.pdf',
    );

    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(input, multiPagePdf);

    const readingPanel = screen.getByLabelText('Extracted text reading panel');
    await waitFor(() => {
      expect(readingPanel).toHaveTextContent('Second page target.');
    });

    // Click sentence on page 2 -> syncs viewer to page 2 / 2
    await user.click(within(readingPanel).getByRole('button', { name: 'Second page target.' }));
    const navGroup = screen.getByRole('group', { name: 'Page navigation' });
    expect(within(navGroup).getByText('2 / 2')).toBeInTheDocument();

    // Start playing from page 2 sentence
    await user.click(screen.getByRole('button', { name: 'Play reading' }));
    expect(speechMock.utterances.at(-1)?.text).toBe('Second page target.');

    // Replace document -> stops previous speech and loads new document
    const replacementPdf = createRealPdfFile(
      [{ lines: [{ text: 'Replacement document text.', x: 72, y: 720 }] }],
      'replacement.pdf',
    );
    const replaceInput = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(replaceInput, replacementPdf);

    await waitFor(() => {
      expect(screen.getByText('Loaded: replacement.pdf')).toBeInTheDocument();
    });
    expect(speechMock.synth.cancel).toHaveBeenCalled();

    await waitFor(() => {
      expect(readingPanel).toHaveTextContent('Replacement document text.');
    });
    expect(readingPanel).not.toHaveTextContent('Second page target.');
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
    expect(screen.getByRole('button', { name: 'Play reading' })).toBeDisabled();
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
});
