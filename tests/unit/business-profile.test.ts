import { describe, expect, it } from 'vitest';
import { updateBusinessProfileSchema } from '@/modules/businesses/schemas';

describe('updateBusinessProfileSchema', () => {
  it('accepts valid profile update input and transforms empty strings to null', () => {
    const parsed = updateBusinessProfileSchema.parse({
      nameEn: 'Bistro Addis',
      nameAm: 'አዲስ ቢስትሮ',
      slug: 'bistro-addis',
      descriptionEn: 'Authentic dining',
      descriptionAm: '',
      phone: '+251111234567',
      email: 'info@bistro.et',
      whatsapp: '',
      website: 'https://bistro.et',
      addressEn: 'Bole Road',
      addressAm: null,
      city: 'Addis Ababa',
      country: 'Ethiopia',
      openingHoursText: 'Mon-Sun: 9am-10pm',
      defaultLocale: 'EN',
    });

    expect(parsed.nameEn).toBe('Bistro Addis');
    expect(parsed.slug).toBe('bistro-addis');
    expect(parsed.descriptionAm).toBeNull();
    expect(parsed.whatsapp).toBeNull();
    expect(parsed.defaultLocale).toBe('EN');
  });

  it('rejects invalid slugs containing spaces or uppercase letters', () => {
    const result1 = updateBusinessProfileSchema.safeParse({
      nameEn: 'Bistro',
      slug: 'Bistro Addis',
    });
    expect(result1.success).toBe(false);

    const result2 = updateBusinessProfileSchema.safeParse({
      nameEn: 'Bistro',
      slug: 'bistro_addis',
    });
    expect(result2.success).toBe(false);
  });

  it('rejects invalid email or website formats', () => {
    const resultEmail = updateBusinessProfileSchema.safeParse({
      nameEn: 'Bistro',
      slug: 'bistro',
      email: 'not-an-email',
    });
    expect(resultEmail.success).toBe(false);

    const resultWeb = updateBusinessProfileSchema.safeParse({
      nameEn: 'Bistro',
      slug: 'bistro',
      website: 'not-a-url',
    });
    expect(resultWeb.success).toBe(false);
  });
});
