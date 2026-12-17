CREATE TYPE "GuestRequestType" AS ENUM ('ORDER', 'ASSISTANCE');
CREATE TYPE "GuestRequestStatus" AS ENUM ('NEW', 'ACKNOWLEDGED', 'COMPLETED', 'CANCELLED');

CREATE TABLE "guest_requests" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "menuId" UUID NOT NULL,
    "outletId" UUID NOT NULL,
    "type" "GuestRequestType" NOT NULL,
    "status" "GuestRequestStatus" NOT NULL DEFAULT 'NEW',
    "submissionKey" UUID NOT NULL,
    "guestName" VARCHAR(120),
    "tableReference" VARCHAR(40),
    "roomReference" VARCHAR(40),
    "notes" VARCHAR(1000),
    "currency" VARCHAR(3) NOT NULL,
    "totalAmount" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "guest_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guest_requests_currency_format_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
    CONSTRAINT "guest_requests_total_amount_check" CHECK ("totalAmount" IS NULL OR "totalAmount" >= 0),
    CONSTRAINT "guest_requests_type_total_check"
      CHECK (("type" = 'ORDER' AND "totalAmount" IS NOT NULL) OR ("type" = 'ASSISTANCE' AND "totalAmount" IS NULL))
);

CREATE TABLE "guest_request_items" (
    "id" UUID NOT NULL,
    "guestRequestId" UUID NOT NULL,
    "menuItemId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "selectedOptions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "lineTotal" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "guest_request_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guest_request_items_quantity_check" CHECK ("quantity" BETWEEN 1 AND 20),
    CONSTRAINT "guest_request_items_unit_price_check" CHECK ("unitPrice" >= 0),
    CONSTRAINT "guest_request_items_line_total_check" CHECK ("lineTotal" >= 0)
);

CREATE INDEX "guest_requests_businessId_status_createdAt_idx"
ON "guest_requests"("businessId", "status", "createdAt" DESC);
CREATE INDEX "guest_requests_outletId_status_createdAt_idx"
ON "guest_requests"("outletId", "status", "createdAt" DESC);
CREATE UNIQUE INDEX "guest_requests_businessId_submissionKey_key"
ON "guest_requests"("businessId", "submissionKey");
CREATE INDEX "guest_request_items_guestRequestId_idx"
ON "guest_request_items"("guestRequestId");

ALTER TABLE "guest_requests"
ADD CONSTRAINT "guest_requests_businessId_fkey"
FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "guest_requests_menuId_businessId_fkey"
FOREIGN KEY ("menuId", "businessId") REFERENCES "menus"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE,
ADD CONSTRAINT "guest_requests_outletId_businessId_fkey"
FOREIGN KEY ("outletId", "businessId") REFERENCES "outlets"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guest_request_items"
ADD CONSTRAINT "guest_request_items_guestRequestId_fkey"
FOREIGN KEY ("guestRequestId") REFERENCES "guest_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
