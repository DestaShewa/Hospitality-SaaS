ALTER TABLE "users"
ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE INDEX "users_deletedAt_idx" ON "users"("deletedAt");

CREATE TYPE "BrandFont" AS ENUM ('SANS', 'SERIF', 'MONO');

ALTER TABLE "businesses"
ADD COLUMN "businessType" TEXT NOT NULL DEFAULT 'Other',
ADD COLUMN "slogan" TEXT,
ADD COLUMN "brandPrimaryColor" TEXT NOT NULL DEFAULT '#183D32',
ADD COLUMN "brandSecondaryColor" TEXT NOT NULL DEFAULT '#F7F5EF',
ADD COLUMN "brandAccentColor" TEXT NOT NULL DEFAULT '#FDE68A',
ADD COLUMN "brandFont" "BrandFont" NOT NULL DEFAULT 'SANS';

CREATE INDEX "businesses_businessType_idx" ON "businesses"("businessType");
