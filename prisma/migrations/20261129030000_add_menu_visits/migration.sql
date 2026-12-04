-- CreateTable
CREATE TABLE "menu_visits" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "visitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_visits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "menu_visitsBusinessId_visitedAt_idx"
  ON "menu_visits"("businessId", "visitedAt" DESC);

-- AddForeignKey
ALTER TABLE "menu_visits"
ADD CONSTRAINT "menu_visits_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "businesses"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
