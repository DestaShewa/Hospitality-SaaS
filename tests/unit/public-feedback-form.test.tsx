import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicFeedbackForm } from '@/components/public-menu/public-feedback-form';

const submissionKey = '11111111-1111-4111-8111-111111111111';
const fetchMock = vi.fn();

describe('Public feedback form', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('crypto', { randomUUID: () => submissionKey });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('submits anonymous English feedback without a rating and clears after success', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: { accepted: true } }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    render(<PublicFeedbackForm slug="addis-cafe" language="en" />);

    const message = screen.getByLabelText('Your feedback');
    fireEvent.change(message, { target: { value: 'A lovely visit.' } });
    fireEvent.submit(message.closest('form')!);

    expect(await screen.findByText(/Your feedback was sent privately/i)).toBeInTheDocument();
    expect(message).toHaveValue('');

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/public/menus/addis-cafe/feedback');
    expect(JSON.parse(String(options.body))).toEqual({
      message: 'A lovely visit.',
      locale: 'EN',
      submissionKey,
      website: '',
    });
  });

  it('supports optional Amharic ratings and prevents concurrent submissions', async () => {
    let finishRequest!: (response: Response) => void;
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        finishRequest = resolve;
      })
    );
    render(<PublicFeedbackForm slug="addis-cafe" language="am" />);

    expect(screen.getByText('መልዕክትዎ ስም-አልባ ነው። ስምዎን ወይም የመገኛ መረጃዎን አንጠይቅም።')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('አስተያየትዎ'), {
      target: { value: 'ጥሩ አገልግሎት።' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ከ5 ደረጃ 4' }));
    fireEvent.submit(screen.getByLabelText('አስተያየትዎ').closest('form')!);
    fireEvent.submit(screen.getByLabelText('አስተያየትዎ').closest('form')!);

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'በመላክ ላይ…' })).toBeDisabled();
    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(options.body))).toMatchObject({
      rating: 4,
      locale: 'AM',
    });

    finishRequest(
      new Response(JSON.stringify({ data: { accepted: true } }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    await waitFor(() => expect(screen.getByText(/አስተያየትዎ ለንግዱ በግል ተልኳል/)).toBeInTheDocument());
  });

  it('shows localized rate-limit errors without revealing server details', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'RATE_LIMITED', message: 'internal limiter details' },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    );
    render(<PublicFeedbackForm slug="addis-cafe" language="am" />);

    fireEvent.change(screen.getByLabelText('አስተያየትዎ'), {
      target: { value: 'አስተያየት።' },
    });
    fireEvent.submit(screen.getByLabelText('አስተያየትዎ').closest('form')!);

    expect(
      await screen.findByText('ብዙ ጊዜ ሞክረዋል። እባክዎ ቆይተው እንደገና ይሞክሩ።')
    ).toBeInTheDocument();
    expect(screen.queryByText('internal limiter details')).not.toBeInTheDocument();
  });
});
