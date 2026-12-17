import { describe, expect, it } from 'vitest';
import {
  createBusinessWithOwnerSchema,
  isUuid,
  normalizeSlug,
  RESERVED_SLUGS,
  slugifyBusinessName,
  slugSchema,
} from '@/modules/admin/schemas';

describe('Platform admin schemas & slug normalization', () => {
  it('slugifies business names cleanly for URL preview', () => {
    expect(slugifyBusinessName('Tomoca Roastery — Bole Branch!')).toBe(
      'tomoca-roastery-bole-branch'
    );
    expect(slugifyBusinessName('  Kaldis   Coffee  ')).toBe('kaldis-coffee');
  });

  it('normalizes user-edited slugs and rejects reserved or malformed slugs', () => {
    expect(normalizeSlug('  Addis_Cafe  01 ')).toBe('addis-cafe-01');
    expect(slugSchema.safeParse('addis-cafe-01').success).toBe(true);

    for (const reserved of ['api', 'admin', 'platform', 'dashboard', 'login', 'm']) {
      expect(RESERVED_SLUGS.has(reserved)).toBe(true);
      const result = slugSchema.safeParse(reserved);
      expect(result.success).toBe(false);
    }

    expect(slugSchema.safeParse('ab').success).toBe(false);
    expect(slugSchema.safeParse('bad$slug').success).toBe(false);
  });

  it('normalizes owner email and optional fields in createBusinessWithOwnerSchema', () => {
    const parsed = createBusinessWithOwnerSchema.parse({
      nameEn: '  Yod Abyssinia  ',
      nameAm: '   ',
      businessType: ' Restaurant ',
      slug: 'Yod_Abyssinia',
      descriptionEn: '',
      phone: ' +251 11 661 2985 ',
      addressEn: ' Bole, Addis Ababa ',
      defaultLocale: 'AM',
      status: 'ACTIVE',
      ownerEmail: '  OWNER@YodAbyssinia.ET ',
      ownerName: '  Selamawit Tadesse ',
      ownerPassword: 'StrongPassword123!',
    });

    expect(parsed.nameEn).toBe('Yod Abyssinia');
    expect(parsed.businessType).toBe('Restaurant');
    expect(parsed.nameAm).toBeNull();
    expect(parsed.descriptionEn).toBeNull();
    expect(parsed.slug).toBe('yod-abyssinia');
    expect(parsed.phone).toBe('+251 11 661 2985');
    expect(parsed.addressEn).toBe('Bole, Addis Ababa');
    expect(parsed.ownerEmail).toBe('owner@yodabyssinia.et');
    expect(parsed.ownerName).toBe('Selamawit Tadesse');
  });

  it('validates branding fields without accepting unsafe logo protocols or invalid colors', () => {
    const base = {
      nameEn: 'Brand Cafe',
      businessType: 'Cafe',
      slug: 'brand-cafe',
      ownerEmail: 'owner@brand.test',
      ownerName: 'Owner Name',
      ownerPassword: 'StrongPass123!',
    };
    expect(createBusinessWithOwnerSchema.safeParse({
      ...base,
      logoUrl: 'https://example.test/logo.png',
      brandPrimaryColor: '#123ABC',
      brandFont: 'SERIF',
      slogan: 'Coffee, made well',
    }).success).toBe(true);
    expect(createBusinessWithOwnerSchema.safeParse({
      ...base,
      logoUrl: 'javascript:alert(1)',
    }).success).toBe(false);
    expect(createBusinessWithOwnerSchema.safeParse({
      ...base,
      brandPrimaryColor: 'red',
    }).success).toBe(false);
  });

  it('validates UUID identifiers safely before querying PostgreSQL', () => {
    expect(isUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid('')).toBe(false);
  });
});
