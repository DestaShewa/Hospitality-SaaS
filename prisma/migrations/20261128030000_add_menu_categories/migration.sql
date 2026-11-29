-- CreateTable
CREATE TABLE "menu_categories" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAm" TEXT,
    "descriptionEn" TEXT,
    "descriptionAm" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isVisible" BOOLEAN NOT NULL DEFAULT true,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "menu_categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "menu_categories_businessId_sortOrder_idx" ON "menu_categories"("businessId", "sortOrder");

-- CreateIndex
CREATE INDEX "menu_categories_businessId_isActive_idx" ON "menu_categories"("businessId", "isActive");

-- CreateIndex
CREATE INDEX "menu_categories_businessId_archivedAt_idx" ON "menu_categories"("businessId", "archivedAt");

-- AddForeignKey
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
