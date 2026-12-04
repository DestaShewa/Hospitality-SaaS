-- AlterTable
ALTER TABLE "users"
ADD COLUMN "disabledAt" TIMESTAMP(3),
ADD COLUMN "createdById" UUID;

-- AlterTable
ALTER TABLE "business_memberships"
ADD COLUMN "displayName" VARCHAR(120);

-- CreateIndex
CREATE INDEX "users_createdById_idx" ON "users"("createdById");
CREATE INDEX "users_disabledAt_idx" ON "users"("disabledAt");

-- AddForeignKey
ALTER TABLE "users"
ADD CONSTRAINT "users_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
