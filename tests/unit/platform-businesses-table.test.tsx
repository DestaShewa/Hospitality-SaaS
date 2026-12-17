import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PlatformBusinessesTable } from '@/components/platform/platform-businesses-table';
import type { PlatformBusinessSummary } from '@/modules/admin/schemas';

const SAMPLE_BUSINESSES: PlatformBusinessSummary[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'tomoca-bole',
    nameEn: 'Tomoca Bole',
    nameAm: 'ቶሞካ ቦሌ',
    businessType: 'Cafe',
    hospitalityType: 'CAFE',
    status: 'ACTIVE',
    defaultLocale: 'EN',
    phone: '+251110000001',
    addressEn: 'Bole',
    createdAt: '2026-11-28T08:00:00.000Z',
    owners: [{ id: 'u-1', name: 'Selamawit', email: 'selam@tomoca.et' }],
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    slug: 'kaldis-piassa',
    nameEn: 'Kaldis Piassa',
    nameAm: null,
    businessType: 'Cafe',
    hospitalityType: 'CAFE',
    status: 'DRAFT',
    defaultLocale: 'AM',
    phone: null,
    addressEn: 'Piassa',
    createdAt: '2026-11-27T08:00:00.000Z',
    owners: [{ id: 'u-2', name: 'Dawit', email: 'dawit@kaldis.et' }],
  },
];

describe('PlatformBusinessesTable', () => {
  it('renders an empty state with Create Business CTA when no businesses exist', () => {
    render(<PlatformBusinessesTable businesses={[]} />);

    expect(screen.getByText(/No businesses onboarded yet/i)).toBeVisible();
    expect(screen.getByRole('link', { name: /Create Business/i })).toHaveAttribute(
      'href',
      '/platform/businesses/new'
    );
  });

  it('filters businesses live by search query and status filter buttons', async () => {
    const user = userEvent.setup();
    render(<PlatformBusinessesTable businesses={SAMPLE_BUSINESSES} />);

    expect(screen.getAllByText('Tomoca Bole').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kaldis Piassa').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Draft' }));
    expect(screen.queryByText('Tomoca Bole')).not.toBeInTheDocument();
    expect(screen.getAllByText('Kaldis Piassa').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.type(screen.getByLabelText(/Search businesses/i), 'selam@tomoca.et');

    expect(screen.getAllByText('Tomoca Bole').length).toBeGreaterThan(0);
    expect(screen.queryByText('Kaldis Piassa')).not.toBeInTheDocument();
  });
});
