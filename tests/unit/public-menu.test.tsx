import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PublicMenuView } from '@/components/public-menu/public-menu';
import type { PublicMenu } from '@/modules/menu/public-menu-service';

const menu: PublicMenu = {
  business: {
    slug: 'addis-cafe',
    nameEn: 'Addis Cafe',
    nameAm: 'አዲስ ካፌ',
    descriptionEn: 'Coffee and more',
    descriptionAm: null,
    phone: null,
    email: null,
    whatsapp: null,
    website: null,
    addressEn: null,
    addressAm: null,
    city: null,
    country: null,
    openingHoursText: null,
    logoUrl: null,
    defaultLocale: 'EN',
  },
  categories: [
    {
      nameEn: 'Coffee',
      nameAm: null,
      descriptionEn: 'Freshly brewed',
      descriptionAm: null,
      items: [
        {
          nameEn: 'Macchiato',
          nameAm: 'ማኪያቶ',
          descriptionEn: 'Ethiopian classic',
          descriptionAm: null,
          price: '85.00',
          currency: 'ETB',
          imageUrl: null,
          isAvailable: false,
        },
      ],
    },
  ],
};

describe('Public menu view', () => {
  it('renders English menu content and an unavailable indicator', () => {
    render(<PublicMenuView menu={menu} language="en" />);

    expect(screen.getByRole('heading', { name: 'Addis Cafe' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Coffee' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Macchiato' })).toBeInTheDocument();
    expect(screen.getByText('Ethiopian classic')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'አማ' })).toHaveAttribute(
      'href',
      '/m/addis-cafe?lang=am'
    );
  });

  it('renders Amharic content and falls back to English for missing translations', () => {
    render(<PublicMenuView menu={menu} language="am" />);

    expect(screen.getByRole('main')).toHaveAttribute('lang', 'am');
    expect(screen.getByRole('heading', { name: 'አዲስ ካፌ' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Coffee' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ማኪያቶ' })).toBeInTheDocument();
    expect(screen.getByText('Ethiopian classic')).toBeInTheDocument();
    expect(screen.getByText('አሁን የለም')).toBeInTheDocument();
  });

  it('shows a useful empty state when no published categories exist', () => {
    render(<PublicMenuView menu={{ ...menu, categories: [] }} language="en" />);

    expect(screen.getByText('Our menu is being prepared')).toBeInTheDocument();
    expect(screen.getByText('Please check back soon.')).toBeInTheDocument();
  });
});
