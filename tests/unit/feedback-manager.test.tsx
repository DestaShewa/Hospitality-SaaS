import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedbackManager } from '@/components/dashboard/feedback-manager';

const pushMock = vi.fn();
const refreshMock = vi.fn();
const fetchMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

describe('FeedbackManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('shows overview counts, feedback details, and filters for the manager', () => {
    render(
      <FeedbackManager
        businessId="business-a"
        feedback={[
          {
            id: 'feedback-a',
            rating: 4,
            message: 'The coffee was excellent.',
            locale: 'EN',
            status: 'OPEN',
            createdAt: new Date('2026-11-29T10:00:00.000Z'),
            updatedAt: new Date('2026-11-29T10:00:00.000Z'),
          },
        ]}
        userRole="MANAGER"
        summary={{ total: 5, open: 3, inProgress: 1, resolved: 1 }}
        filter="ALL"
        page={1}
        totalPages={1}
      />
    );

    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('The coffee was excellent.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('The coffee was excellent.'));
    expect(screen.getByText('Feedback details')).toBeInTheDocument();
  });

  it('allows OWNER or MANAGER to persist a status change', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ success: true, feedback: { status: 'RESOLVED', updatedAt: '2026-11-29T10:00:00.000Z' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    render(
      <FeedbackManager
        businessId="business-a"
        feedback={[
          {
            id: 'feedback-a',
            rating: null,
            message: 'Please improve the sign.',
            locale: 'EN',
            status: 'OPEN',
            createdAt: new Date('2026-11-29T10:00:00.000Z'),
            updatedAt: new Date('2026-11-29T10:00:00.000Z'),
          },
        ]}
        userRole="OWNER"
        summary={{ total: 1, open: 1, inProgress: 0, resolved: 0 }}
        filter="ALL"
        page={1}
        totalPages={1}
      />
    );

    fireEvent.change(screen.getByText('Status').querySelector('select')!, {
      target: { value: 'RESOLVED' },
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(fetchMock.mock.calls[0][0]).toContain('/feedback/feedback-a');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ status: 'RESOLVED' });
    expect(await screen.findByText('Feedback status updated.')).toBeInTheDocument();
  });

  it('shows read-only status access for Staff', () => {
    render(
      <FeedbackManager
        businessId="business-a"
        feedback={[
          {
            id: 'feedback-a',
            rating: 5,
            message: 'Excellent service.',
            locale: 'AM',
            status: 'IN_PROGRESS',
            createdAt: new Date('2026-11-29T10:00:00.000Z'),
            updatedAt: new Date('2026-11-29T10:00:00.000Z'),
          },
        ]}
        userRole="STAFF"
        summary={{ total: 1, open: 0, inProgress: 1, resolved: 0 }}
        filter="ALL"
        page={1}
        totalPages={1}
      />
    );

    expect(screen.getByText('Staff members have read-only feedback access.')).toBeInTheDocument();
    expect(screen.queryByText('Status', { selector: 'label' })).not.toBeInTheDocument();
  });
});
