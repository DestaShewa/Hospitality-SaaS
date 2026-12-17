CREATE TYPE "HospitalityType" AS ENUM ('RESTAURANT', 'HOTEL', 'RESORT', 'CAFE', 'OTHER');
CREATE TYPE "OutletType" AS ENUM (
    'RESTAURANT',
    'BAR',
    'ROOM_SERVICE',
    'POOL_BAR',
    'BEACH_RESTAURANT',
    'COFFEE_SHOP',
    'MINIBAR',
    'LOUNGE',
    'OTHER'
);
CREATE TYPE "MenuType" AS ENUM (
    'GENERAL',
    'BREAKFAST',
    'LUNCH',
    'DINNER',
    'ROOM_SERVICE',
    'BAR',
    'MINIBAR',
    'SPECIALS',
    'OTHER'
);
CREATE TYPE "GuestServiceType" AS ENUM (
    'LAUNDRY',
    'HOUSEKEEPING',
    'SPA',
    'WELLNESS',
    'ACTIVITY',
    'OTHER'
);

ALTER TABLE "businesses"
ADD COLUMN "hospitalityType" "HospitalityType" NOT NULL DEFAULT 'OTHER';

UPDATE "businesses"
SET "hospitalityType" = CASE
    WHEN lower(trim("businessType")) IN ('restaurant', 'restaurants') THEN 'RESTAURANT'::"HospitalityType"
    WHEN lower(trim("businessType")) IN ('hotel', 'hotels') THEN 'HOTEL'::"HospitalityType"
    WHEN lower(trim("businessType")) IN ('resort', 'resorts') THEN 'RESORT'::"HospitalityType"
    WHEN lower(trim("businessType")) IN ('cafe', 'café', 'coffee shop', 'coffee shops') THEN 'CAFE'::"HospitalityType"
    ELSE 'OTHER'::"HospitalityType"
END;

CREATE INDEX "businesses_hospitalityType_idx" ON "businesses"("hospitalityType");

CREATE TABLE "outlets" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "nameEn" VARCHAR(120) NOT NULL,
    "nameAm" VARCHAR(120),
    "type" "OutletType" NOT NULL DEFAULT 'OTHER',
    "descriptionEn" VARCHAR(500),
    "descriptionAm" VARCHAR(500),
    "phone" VARCHAR(40),
    "email" VARCHAR(254),
    "whatsapp" VARCHAR(40),
    "website" VARCHAR(2048),
    "addressEn" VARCHAR(200),
    "addressAm" VARCHAR(200),
    "openingHoursText" VARCHAR(300),
    "timeZone" VARCHAR(100) NOT NULL DEFAULT 'Africa/Addis_Ababa',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outlets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "menus" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "nameEn" VARCHAR(120) NOT NULL,
    "nameAm" VARCHAR(120),
    "type" "MenuType" NOT NULL DEFAULT 'GENERAL',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'ETB',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "outlet_hours" (
    "id" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "dayOfWeek" SMALLINT NOT NULL,
    "opensAt" VARCHAR(5),
    "closesAt" VARCHAR(5),
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "outlet_hours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "outlet_hours_dayOfWeek_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6)
);

CREATE TABLE "menu_hours" (
    "id" UUID NOT NULL,
    "menuId" UUID NOT NULL,
    "dayOfWeek" SMALLINT NOT NULL,
    "opensAt" VARCHAR(5),
    "closesAt" VARCHAR(5),
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_hours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menu_hours_dayOfWeek_check" CHECK ("dayOfWeek" BETWEEN 0 AND 6)
);

CREATE TABLE "guest_services" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "outletId" UUID,
    "type" "GuestServiceType" NOT NULL DEFAULT 'OTHER',
    "nameEn" VARCHAR(120) NOT NULL,
    "nameAm" VARCHAR(120),
    "descriptionEn" VARCHAR(500),
    "descriptionAm" VARCHAR(500),
    "phone" VARCHAR(40),
    "email" VARCHAR(254),
    "openingHoursText" VARCHAR(300),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guest_services_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "outlets_businessId_slug_key" ON "outlets"("businessId", "slug");
CREATE UNIQUE INDEX "outlets_id_businessId_key" ON "outlets"("id", "businessId");
CREATE INDEX "outlets_businessId_isActive_sortOrder_idx" ON "outlets"("businessId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "outlets_one_default_per_business" ON "outlets"("businessId") WHERE "isDefault";
CREATE UNIQUE INDEX "menus_businessId_slug_key" ON "menus"("businessId", "slug");
CREATE UNIQUE INDEX "menus_id_businessId_key" ON "menus"("id", "businessId");
CREATE INDEX "menus_businessId_outletId_isActive_sortOrder_idx" ON "menus"("businessId", "outletId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "menus_one_default_per_business" ON "menus"("businessId") WHERE "isDefault";
CREATE UNIQUE INDEX "outlet_hours_outletId_dayOfWeek_key" ON "outlet_hours"("outletId", "dayOfWeek");
CREATE INDEX "outlet_hours_outletId_idx" ON "outlet_hours"("outletId");
CREATE UNIQUE INDEX "menu_hours_menuId_dayOfWeek_key" ON "menu_hours"("menuId", "dayOfWeek");
CREATE INDEX "menu_hours_menuId_idx" ON "menu_hours"("menuId");
CREATE INDEX "guest_services_businessId_isActive_sortOrder_idx" ON "guest_services"("businessId", "isActive", "sortOrder");
CREATE INDEX "guest_services_outletId_idx" ON "guest_services"("outletId");

INSERT INTO "outlets" (
    "id", "businessId", "slug", "nameEn", "type", "isActive", "isDefault",
    "sortOrder", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid(),
    "id",
    'main',
    "nameEn",
    CASE "hospitalityType"
        WHEN 'CAFE' THEN 'COFFEE_SHOP'::"OutletType"
        WHEN 'RESTAURANT' THEN 'RESTAURANT'::"OutletType"
        WHEN 'HOTEL' THEN 'RESTAURANT'::"OutletType"
        WHEN 'RESORT' THEN 'RESTAURANT'::"OutletType"
        ELSE 'OTHER'::"OutletType"
    END,
    true,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "businesses";

INSERT INTO "menus" (
    "id", "businessId", "outletId", "slug", "nameEn", "type", "currency",
    "isActive", "isDefault", "sortOrder", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid(),
    outlet."businessId",
    outlet."id",
    'main',
    'Main Menu',
    'GENERAL'::"MenuType",
    'ETB',
    true,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "outlets" AS outlet;

ALTER TABLE "menu_categories" ADD COLUMN "menuId" UUID;

UPDATE "menu_categories" AS category
SET "menuId" = menu."id"
FROM "menus" AS menu
WHERE menu."businessId" = category."businessId"
  AND menu."isDefault" = true;

ALTER TABLE "menu_categories"
ALTER COLUMN "menuId" SET NOT NULL;

CREATE INDEX "menu_categories_menuId_sortOrder_idx" ON "menu_categories"("menuId", "sortOrder");

ALTER TABLE "outlets"
ADD CONSTRAINT "outlets_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "menus"
ADD CONSTRAINT "menus_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "menus_outletId_fkey"
FOREIGN KEY ("outletId", "businessId") REFERENCES "outlets"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "outlet_hours"
ADD CONSTRAINT "outlet_hours_outletId_fkey"
FOREIGN KEY ("outletId") REFERENCES "outlets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "menu_hours"
ADD CONSTRAINT "menu_hours_menuId_fkey"
FOREIGN KEY ("menuId") REFERENCES "menus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "guest_services"
ADD CONSTRAINT "guest_services_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "guest_services_outletId_fkey"
FOREIGN KEY ("outletId", "businessId") REFERENCES "outlets"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "menu_categories"
ADD CONSTRAINT "menu_categories_menuId_fkey"
FOREIGN KEY ("menuId", "businessId") REFERENCES "menus"("id", "businessId") ON DELETE CASCADE ON UPDATE CASCADE;
