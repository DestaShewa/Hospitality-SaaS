-- AlterTable
ALTER TABLE "feedback" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- RenameIndex
ALTER INDEX "menu_visitsBusinessId_visitedAt_idx" RENAME TO "menu_visits_businessId_visitedAt_idx";
