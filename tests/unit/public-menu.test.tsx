import { fireEvent, render, screen } from '@testing-library/react';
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
    facebookUrl: null,
    instagramUrl: null,
    tiktokUrl: null,
    addressEn: null,
    addressAm: null,
    city: null,
    country: null,
    openingHoursText: null,
    timeZone: 'Africa/Addis_Ababa',
    logoUrl: null,
    coverImageUrl: null,
    slogan: 'Coffee, made well',
    brandPrimaryColor: '#183D32',
    brandSecondaryColor: '#F7F5EF',
    brandAccentColor: '#FDE68A',
    brandFont: 'SANS',
    defaultLocale: 'EN',
  },
  menu: {
    id: 'menu-1',
    slug: 'main',
    nameEn: 'Main Menu',
    nameAm: null,
    type: 'GENERAL',
    currency: 'ETB',
    isDefault: true,
    availability: [],
  },
  availableMenus: [
    {
      id: 'menu-1',
      slug: 'main',
      nameEn: 'Main Menu',
      nameAm: null,
      type: 'GENERAL',
      isDefault: true,
    },
  ],
  categories: [
    {
      nameEn: 'Coffee',
      nameAm: null,
      descriptionEn: 'Freshly brewed',
      descriptionAm: null,
      items: [
        {
          id: 'item-1',
          nameEn: 'Macchiato',
          nameAm: 'ማኪያቶ',
          descriptionEn: 'Ethiopian classic',
          descriptionAm: null,
          price: '85.00',
          currency: 'ETB',
          imageUrl: null,
          isAvailable: false,
          ingredientsEn: null,
          ingredientsAm: null,
          dietaryTags: [],
          allergens: [],
          isChefRecommended: false,
          specialLabelEn: null,
          specialLabelAm: null,
          specialPrice: null,
          availableFrom: null,
          availableUntil: null,
          optionGroups: [],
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
    expect(screen.getByText('Coffee, made well')).toBeInTheDocument();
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

  it('filters menu items with the accessible search control', () => {
    render(<PublicMenuView menu={menu} language="en" />);

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the menu' }), {
      target: { value: 'tea' },
    });

    expect(screen.getByRole('status')).toHaveTextContent('No menu items match your search.');
    expect(screen.queryByRole('heading', { name: 'Macchiato' })).not.toBeInTheDocument();
  });

  it('keeps the selected outlet menu when switching display language', () => {
    render(
      <PublicMenuView
        menu={{
          ...menu,
          menu: { ...menu.menu, slug: 'pool-bar', isDefault: false },
        }}
        language="en"
      />
    );

    expect(screen.getByRole('link', { name: 'አማ' })).toHaveAttribute(
      'href',
      '/m/addis-cafe/pool-bar?lang=am'
    );
  });

  it('adds an available menu item to the optional order request', () => {
    render(
      <PublicMenuView
        menu={{
          ...menu,
          categories: [
            {
              ...menu.categories[0]!,
              items: [{ ...menu.categories[0]!.items[0]!, isAvailable: true }],
            },
          ],
        }}
        language="en"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Add to order: Macchiato' }));

    expect(screen.getByRole('button', { name: 'Added: Macchiato' })).toBeInTheDocument();
    expect(screen.getByLabelText('Send request')).toHaveValue('ORDER');
    expect(screen.getByRole('group', { name: 'Macchiato' })).toBeInTheDocument();
    expect(screen.getByLabelText('Quantity')).toHaveValue(1);
  });
});
