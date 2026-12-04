-- CreateTable
CREATE TABLE "feedback" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "rating" INTEGER,
    "message" VARCHAR(1000) NOT NULL,
    "locale" "Locale",
    "submissionKey" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "feedback_rating_range_check" CHECK ("rating" IS NULL OR ("rating" >= 1 AND "rating" <= 5))
);

-- CreateIndex
CREATE UNIQUE INDEX "feedback_businessId_submissionKey_key" ON "feedback"("businessId", "submissionKey");

-- CreateIndex
CREATE INDEX "feedback_businessId_createdAt_idx" ON "feedback"("businessId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
