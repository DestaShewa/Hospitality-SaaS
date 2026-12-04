import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MenuVisitBeacon } from '@/components/public-menu/menu-visit-beacon';

describe('MenuVisitBeacon', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 201 })));
  });

  it('tracks one public visit per slug per day in the current tab session', async () => {
    const { rerender } = render(<MenuVisitBeacon slug="addis-cafe" />);
    rerender(<MenuVisitBeacon slug="addis-cafe" />);

    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
    expect(fetch).toHaveBeenCalledWith(
      '/api/public/menus/addis-cafe/visit',
      expect.objectContaining({ method: 'POST', keepalive: true })
    );
  });

  it('does not track a second visit in the same session-storage day', async () => {
    render(<MenuVisitBeacon slug="addis-cafe" />);
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce());

    render(<MenuVisitBeacon slug="addis-cafe" />);
    await Promise.resolve();
    expect(fetch).toHaveBeenCalledOnce();
  });
});
