CREATE TYPE "MenuItemOptionSelection" AS ENUM ('SINGLE', 'MULTIPLE');

ALTER TABLE "businesses"
ADD COLUMN "coverImageUrl" TEXT;

ALTER TABLE "outlets"
ADD COLUMN "coverImageUrl" VARCHAR(2048),
ADD COLUMN "facebookUrl" VARCHAR(2048),
ADD COLUMN "instagramUrl" VARCHAR(2048),
ADD COLUMN "tiktokUrl" VARCHAR(2048);

ALTER TABLE "menus"
ADD CONSTRAINT "menus_currency_format_check" CHECK ("currency" ~ '^[A-Z]{3}$');

ALTER TABLE "menu_items"
ADD COLUMN "ingredientsEn" TEXT,
ADD COLUMN "ingredientsAm" TEXT,
ADD COLUMN "dietaryTags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "allergens" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "isChefRecommended" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "specialLabelEn" TEXT,
ADD COLUMN "specialLabelAm" TEXT,
ADD COLUMN "specialPrice" DECIMAL(10,2),
ADD COLUMN "availableFrom" TIMESTAMP(3),
ADD COLUMN "availableUntil" TIMESTAMP(3),
ADD CONSTRAINT "menu_items_availability_window_check"
  CHECK ("availableFrom" IS NULL OR "availableUntil" IS NULL OR "availableFrom" < "availableUntil"),
ADD CONSTRAINT "menu_items_special_price_check"
  CHECK ("specialPrice" IS NULL OR ("specialPrice" >= 0 AND "specialPrice" <= "price"));

ALTER TABLE "menu_items"
ADD CONSTRAINT "menu_items_currency_format_check" CHECK ("currency" ~ '^[A-Z]{3}$');

CREATE INDEX "menu_items_businessId_isChefRecommended_isAvailable_idx"
ON "menu_items"("businessId", "isChefRecommended", "isAvailable");

CREATE INDEX "menu_items_availableFrom_availableUntil_idx"
ON "menu_items"("availableFrom", "availableUntil");

CREATE TABLE "menu_item_option_groups" (
    "id" UUID NOT NULL,
    "menuItemId" UUID NOT NULL,
    "nameEn" VARCHAR(120) NOT NULL,
    "nameAm" VARCHAR(120),
    "selection" "MenuItemOptionSelection" NOT NULL DEFAULT 'SINGLE',
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "minSelections" INTEGER NOT NULL DEFAULT 0,
    "maxSelections" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "menu_item_option_groups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menu_item_option_groups_selection_bounds_check"
      CHECK ("minSelections" >= 0 AND "maxSelections" >= "minSelections" AND "maxSelections" > 0),
    CONSTRAINT "menu_item_option_groups_required_check"
      CHECK (NOT "isRequired" OR "minSelections" > 0)
);

CREATE TABLE "menu_item_options" (
    "id" UUID NOT NULL,
    "groupId" UUID NOT NULL,
    "nameEn" VARCHAR(120) NOT NULL,
    "nameAm" VARCHAR(120),
    "priceDelta" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "menu_item_options_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menu_item_options_priceDelta_check" CHECK ("priceDelta" >= 0)
);

CREATE INDEX "menu_item_option_groups_menuItemId_sortOrder_idx"
ON "menu_item_option_groups"("menuItemId", "sortOrder");

CREATE INDEX "menu_item_options_groupId_sortOrder_idx"
ON "menu_item_options"("groupId", "sortOrder");

ALTER TABLE "menu_item_option_groups"
ADD CONSTRAINT "menu_item_option_groups_menuItemId_fkey"
FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "menu_item_options"
ADD CONSTRAINT "menu_item_options_groupId_fkey"
FOREIGN KEY ("groupId") REFERENCES "menu_item_option_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;
