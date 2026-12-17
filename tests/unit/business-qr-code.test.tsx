import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BusinessQrCode } from '@/components/dashboard/business-qr-code';

const props = {
  businessNameEn: 'Addis Cafe',
  businessNameAm: 'አዲስ ካፌ',
  publicMenuUrl: 'https://hospitality.example/m/addis-cafe',
  qrApiUrl: '/api/dashboard/11111111-1111-4111-8111-111111111111/qr',
  downloadFilename: 'addis-cafe-menu-qr.png',
  menus: [
    {
      id: 'menu-1',
      nameEn: 'Main Menu',
      isDefault: true,
      publicMenuUrl: 'https://hospitality.example/m/addis-cafe',
      downloadFilename: 'addis-cafe-menu-qr.png',
    },
  ],
};

describe('Business QR code controls', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('displays the public URL, preview, and downloadable PNG filename', () => {
    render(<BusinessQrCode {...props} />);

    expect(screen.getByLabelText('Public menu URL')).toHaveValue(props.publicMenuUrl);
    expect(screen.getByAltText('QR code for Addis Cafe public menu')).toHaveAttribute(
      'src',
      expect.stringContaining(props.qrApiUrl)
    );

    const downloadLink = screen.getByRole('link', { name: 'Download PNG' });
    expect(downloadLink).toHaveAttribute('href', `${props.qrApiUrl}?download=1`);
    expect(downloadLink).toHaveAttribute('download', 'addis-cafe-menu-qr.png');
  });

  it('selects a distinct menu URL and QR code', () => {
    render(
      <BusinessQrCode
        {...props}
        menus={[
          ...props.menus,
          {
            id: 'menu-2',
            nameEn: 'Pool Bar Menu',
            isDefault: false,
            publicMenuUrl: 'https://hospitality.example/m/addis-cafe/pool-bar-menu',
            downloadFilename: 'addis-cafe-pool-bar-menu-menu-qr.png',
          },
        ]}
      />
    );

    fireEvent.change(screen.getByLabelText('Menu'), { target: { value: 'menu-2' } });

    expect(screen.getByLabelText('Public menu URL')).toHaveValue(
      'https://hospitality.example/m/addis-cafe/pool-bar-menu'
    );
    expect(screen.getByAltText('QR code for Addis Cafe public menu')).toHaveAttribute(
      'src',
      expect.stringContaining('?menuId=menu-2')
    );
  });

  it('copies the URL for the currently selected menu', async () => {
    const writeText = vi.mocked(navigator.clipboard.writeText);
    render(
      <BusinessQrCode
        {...props}
        menus={[
          ...props.menus,
          {
            id: 'menu-2',
            nameEn: 'Pool Bar Menu',
            isDefault: false,
            publicMenuUrl: 'https://hospitality.example/m/addis-cafe/pool-bar-menu',
            downloadFilename: 'addis-cafe-pool-bar-menu-menu-qr.png',
          },
        ]}
      />
    );

    fireEvent.change(screen.getByLabelText('Menu'), { target: { value: 'menu-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        'https://hospitality.example/m/addis-cafe/pool-bar-menu'
      );
    });
  });

  it('copies the public URL and confirms success', async () => {
    const writeText = vi.mocked(navigator.clipboard.writeText);
    render(<BusinessQrCode {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));

    await waitFor(() => expect(screen.getByText('Menu link copied.')).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith(props.publicMenuUrl);
  });

  it('reports clipboard failures without hiding the menu URL', async () => {
    vi.mocked(navigator.clipboard.writeText).mockRejectedValue(new Error('Permission denied'));
    render(<BusinessQrCode {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }));

    expect(
      await screen.findByText('Could not copy the link. Select and copy the URL above.')
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Public menu URL')).toHaveValue(props.publicMenuUrl);
  });

  it('opens the browser print dialog', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    render(<BusinessQrCode {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Print QR code' }));

    expect(print).toHaveBeenCalledOnce();
  });

  it('offers retry feedback if the authenticated preview cannot load', async () => {
    render(<BusinessQrCode {...props} />);
    fireEvent.error(screen.getByAltText('QR code for Addis Cafe public menu'));

    expect(await screen.findByText('QR code preview couldn’t be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
