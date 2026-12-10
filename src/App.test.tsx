import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

function makeValidPdf(name = 'guide.pdf'): File {
  return new File(['%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF'], name, {
    type: 'application/pdf',
    lastModified: 1730000000000,
  });
}

describe('Voxire App — Milestone 1', () => {
  it('renders VOXIRE header, viewer landmark, and audio player landmark', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'VOXIRE' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'PDF Document Viewer' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Voxire Audio Player' })).toBeInTheDocument();
    expect(screen.getByText('No PDF loaded')).toBeInTheDocument();
  });

  it('shows an error alert when an invalid non-PDF file is uploaded', async () => {
    render(<App />);
    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    const badFile = new File(['plain text'], 'readme.txt', { type: 'text/plain' });

    fireEvent.change(input, { target: { files: [badFile] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Unable to load PDF');
    expect(alert).toHaveTextContent('readme.txt');
  });

  it('shows an error alert when an empty 0-byte PDF is uploaded', async () => {
    render(<App />);
    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    const emptyPdf = new File([], 'blank.pdf', { type: 'application/pdf' });

    fireEvent.change(input, { target: { files: [emptyPdf] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('empty (0 bytes)');
  });

  it('uploads a valid PDF via file input, displays filename, and supports removing it', async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    const pdf = makeValidPdf('accessible-handbook.pdf');

    await user.upload(input, pdf);

    await waitFor(() => {
      expect(screen.getByText('Loaded: accessible-handbook.pdf')).toBeInTheDocument();
    });

    expect(screen.getByText('PDF Validated')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'accessible-handbook.pdf' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'accessible-handbook.pdf' }),
    ).toBeInTheDocument();

    // Playback and page navigation remain disabled until Milestones 2-3
    expect(screen.getByRole('button', { name: 'Play reading' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

    // Remove PDF resets to initial upload state
    await user.click(screen.getByRole('button', { name: 'Remove PDF' }));
    expect(screen.getByText('No PDF loaded')).toBeInTheDocument();
  });

  it('accepts a valid PDF via drag and drop', async () => {
    render(<App />);

    const dropzone = screen.getByRole('button', {
      name: 'Upload a PDF file by clicking or dragging and dropping',
    });
    const pdf = makeValidPdf('dropped-paper.pdf');

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [pdf],
      },
    });

    await waitFor(() => {
      expect(screen.getByText('Loaded: dropped-paper.pdf')).toBeInTheDocument();
    });
  });

  it('updates selected playback speed radio option', async () => {
    const user = userEvent.setup();
    render(<App />);

    const speed15 = screen.getByRole('radio', { name: '1.5x' });
    expect(speed15).toHaveAttribute('aria-checked', 'false');

    await user.click(speed15);
    expect(speed15).toHaveAttribute('aria-checked', 'true');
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

  it('renders the Desert Dusk editorial hero and upload section copy before upload', () => {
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

  it('transitions from landing hero into reader interface on upload and supports zoom controls', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('region', { name: 'VOXIRE Introduction' })).toBeInTheDocument();

    const input = screen.getByLabelText('Choose PDF file') as HTMLInputElement;
    await user.upload(input, makeValidPdf('editorial-essay.pdf'));

    await waitFor(() => {
      expect(screen.getByText('Loaded: editorial-essay.pdf')).toBeInTheDocument();
    });

    // Landing hero collapses so the reader interface takes focus
    expect(screen.queryByRole('region', { name: 'VOXIRE Introduction' })).not.toBeInTheDocument();

    // Zoom controls respond cleanly in the reader workspace
    const zoomGroup = screen.getByRole('group', { name: 'Zoom controls' });
    expect(within(zoomGroup).getByText('100%')).toBeInTheDocument();
    await user.click(within(zoomGroup).getByRole('button', { name: 'Zoom in' }));
    expect(within(zoomGroup).getByText('115%')).toBeInTheDocument();
    await user.click(within(zoomGroup).getByRole('button', { name: 'Zoom out' }));
    expect(within(zoomGroup).getByText('100%')).toBeInTheDocument();

    // Removing the PDF returns cleanly to the hero landing view
    await user.click(screen.getByRole('button', { name: 'Remove PDF' }));
    expect(screen.getByRole('region', { name: 'VOXIRE Introduction' })).toBeInTheDocument();
  });
});

