import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { usePathnameMock } = vi.hoisted(() => ({
  usePathnameMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}));

import { PlatformNavigation } from '@/components/platform/platform-navigation';

describe('PlatformNavigation', () => {
  beforeEach(() => {
    usePathnameMock.mockReset();
  });

  it('exposes all navigation destinations and marks the current page', () => {
    usePathnameMock.mockReturnValue('/platform/users');

    render(<PlatformNavigation />);

    expect(screen.getByRole('navigation', { name: 'Platform administration' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Businesses' })).toHaveAttribute('href', '/platform');
    expect(screen.getByRole('link', { name: 'New Business' })).toHaveAttribute(
      'href',
      '/platform/businesses/new'
    );
  });

  it('marks business details as part of the businesses section', () => {
    usePathnameMock.mockReturnValue('/platform/businesses/business-id');

    render(<PlatformNavigation />);

    expect(screen.getByRole('link', { name: 'Businesses' })).toHaveAttribute(
      'aria-current',
      'location'
    );
  });
});
