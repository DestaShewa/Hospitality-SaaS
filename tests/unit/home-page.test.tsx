import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HomePage from '@/app/page';

describe('HomePage', () => {
  it('renders the main heading, English and Amharic content, and health endpoint link', () => {
    render(<HomePage />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Digital QR Menus & Guest Experience Platform/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 2, name: 'English' })).toBeInTheDocument();
    expect(
      screen.getByText(/Bilingual digital menus, business workspaces, and anonymous guest feedback\./i)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 2, name: 'አማርኛ (Amharic)' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/ለምግብ ቤቶች እና ካፌዎች የQR ዲጂታል ሜኑ እና የእንግዳ አስተያየት መድረክ።/)
    ).toBeInTheDocument();

    const healthLink = screen.getByRole('link', { name: /Check Health Endpoint/i });
    expect(healthLink).toBeInTheDocument();
    expect(healthLink).toHaveAttribute('href', '/api/health');
  });
});
