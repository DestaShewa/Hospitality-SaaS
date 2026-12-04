-- CreateEnum
CREATE TYPE "FeedbackStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

-- AlterTable
ALTER TABLE "feedback"
  ADD COLUMN "status" "FeedbackStatus" NOT NULL DEFAULT 'OPEN',
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "feedback_businessId_status_createdAt_idx"
  ON "feedback"("businessId", "status", "createdAt" DESC);
