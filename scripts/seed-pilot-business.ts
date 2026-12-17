import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { parseServerEnv } from '../src/lib/env-schema';

const DEMO_SLUG = 'pilot-demo-cafe';
const CONFIRMATION = 'seed-pilot-demo-cafe';

async function main(): Promise<void> {
  const env = parseServerEnv(process.env);
  if (env.NODE_ENV === 'production') {
    throw new Error('Pilot demo data cannot be seeded from a production runtime.');
  }
  if (process.env.PILOT_SEED_CONFIRMATION !== CONFIRMATION) {
    throw new Error(`Set PILOT_SEED_CONFIRMATION=${CONFIRMATION} to explicitly create demo data.`);
  }

  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    await prisma.$connect();
    const existing = await prisma.business.findUnique({
      where: { slug: DEMO_SLUG },
      select: { id: true },
    });
    if (existing) {
      console.info(`Skipped ${DEMO_SLUG}; an existing business was left unchanged.`);
      return;
    }

    await prisma.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: {
          slug: DEMO_SLUG,
          nameEn: 'Pilot Demo Cafe',
          nameAm: 'የሙከራ ካፌ',
          businessType: 'Cafe',
          hospitalityType: 'CAFE',
          descriptionEn: 'Sample menu data for a controlled pilot environment.',
          descriptionAm: 'ለሙከራ አካባቢ የናሙና ምናሌ መረጃ።',
          phone: '+251 11 555 0100',
          addressEn: 'Bole, Addis Ababa',
          addressAm: 'ቦሌ፣ አዲስ አበባ',
          city: 'Addis Ababa',
          country: 'Ethiopia',
          openingHoursText: 'Daily, 08:00–21:00',
          slogan: 'Coffee, made well.',
          status: 'ACTIVE',
        },
        select: { id: true },
      });

      await tx.subscription.create({
        data: {
          businessId: business.id,
          planName: 'PILOT',
          status: 'TRIAL',
          startsAt: new Date(),
        },
      });

      const menu = await tx.menu.create({
        data: {
          businessId: business.id,
          slug: 'main-menu',
          nameEn: 'Main Menu',
          nameAm: 'ዋና ምናሌ',
          type: 'GENERAL',
          currency: 'ETB',
          isDefault: true,
        },
        select: { id: true },
      });

      await tx.menuHours.createMany({
        data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          menuId: menu.id,
          dayOfWeek,
          opensAt: '08:00',
          closesAt: '21:00',
          isClosed: false,
        })),
      });

      const coffeeCategory = await tx.menuCategory.create({
        data: {
          businessId: business.id,
          menuId: menu.id,
          nameEn: 'Coffee',
          nameAm: 'ቡና',
          descriptionEn: 'Espresso drinks prepared to order.',
          isActive: true,
          isPublished: true,
          isVisible: true,
        },
        select: { id: true },
      });
      const breakfastCategory = await tx.menuCategory.create({
        data: {
          businessId: business.id,
          menuId: menu.id,
          nameEn: 'Breakfast',
          nameAm: 'ቁርስ',
          descriptionEn: 'A few favorites to start the day.',
          isActive: true,
          isPublished: true,
          isVisible: true,
          sortOrder: 1,
        },
        select: { id: true },
      });

      const cappuccino = await tx.menuItem.create({
        data: {
          businessId: business.id,
          categoryId: coffeeCategory.id,
          nameEn: 'Cappuccino',
          nameAm: 'ካፑቺኖ',
          descriptionEn: 'Double espresso with steamed milk.',
          ingredientsEn: 'Espresso, milk',
          ingredientsAm: 'ኤስፕሬሶ፣ ወተት',
          price: '160.00',
          currency: 'ETB',
          dietaryTags: ['VEGETARIAN'],
          allergens: ['MILK'],
          isChefRecommended: true,
          isPublished: true,
          isVisible: true,
          isAvailable: true,
        },
        select: { id: true },
      });
      const milkGroup = await tx.menuItemOptionGroup.create({
        data: {
          menuItemId: cappuccino.id,
          nameEn: 'Milk',
          nameAm: 'ወተት',
          selection: 'SINGLE',
          isRequired: true,
          minSelections: 1,
          maxSelections: 1,
        },
        select: { id: true },
      });
      await tx.menuItemOption.createMany({
        data: [
          { groupId: milkGroup.id, nameEn: 'Whole milk', nameAm: 'ሙሉ ወተት' },
          {
            groupId: milkGroup.id,
            nameEn: 'Oat milk',
            nameAm: 'የአጃ ወተት',
            priceDelta: '40.00',
          },
        ],
      });

      await tx.menuItem.create({
        data: {
          businessId: business.id,
          categoryId: coffeeCategory.id,
          nameEn: 'Macchiato',
          nameAm: 'ማኪያቶ',
          descriptionEn: 'Espresso with a touch of milk.',
          ingredientsEn: 'Espresso, milk',
          price: '110.00',
          currency: 'ETB',
          allergens: ['MILK'],
          isPublished: true,
          isVisible: true,
          isAvailable: true,
          sortOrder: 1,
        },
      });
      await tx.menuItem.create({
        data: {
          businessId: business.id,
          categoryId: breakfastCategory.id,
          nameEn: 'Avocado Toast',
          nameAm: 'የአቮካዶ ቶስት',
          descriptionEn: 'Toasted bread with avocado and tomato.',
          ingredientsEn: 'Bread, avocado, tomato, sesame',
          price: '240.00',
          currency: 'ETB',
          dietaryTags: ['VEGETARIAN'],
          allergens: ['GLUTEN', 'SESAME'],
          isPublished: true,
          isVisible: true,
          isAvailable: true,
        },
      });
    });

    console.info(
      `Created ${DEMO_SLUG} with a published sample menu. No user account was created; assign a pilot owner through the platform dashboard.`
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('Pilot seed failed.', {
    errorName: error instanceof Error ? error.name : 'UnknownError',
  });
  process.exitCode = 1;
});
