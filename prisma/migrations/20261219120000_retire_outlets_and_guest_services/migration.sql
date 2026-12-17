CREATE TABLE "legacy_hospitality_records" (
    "id" UUID NOT NULL,
    "businessId" UUID NOT NULL,
    "recordType" VARCHAR(40) NOT NULL,
    "sourceId" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "legacy_hospitality_records_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "legacy_hospitality_records_businessId_recordType_idx"
ON "legacy_hospitality_records"("businessId", "recordType");
CREATE INDEX "legacy_hospitality_records_sourceId_recordType_idx"
ON "legacy_hospitality_records"("sourceId", "recordType");

ALTER TABLE "businesses"
ADD COLUMN "facebookUrl" VARCHAR(2048),
ADD COLUMN "instagramUrl" VARCHAR(2048),
ADD COLUMN "tiktokUrl" VARCHAR(2048),
ADD COLUMN "timeZone" VARCHAR(100) NOT NULL DEFAULT 'Africa/Addis_Ababa';

INSERT INTO "legacy_hospitality_records" (
    "id", "businessId", "recordType", "sourceId", "payload", "archivedAt"
)
SELECT gen_random_uuid(), outlet."businessId", 'OUTLET', outlet."id", to_jsonb(outlet), CURRENT_TIMESTAMP
FROM "outlets" AS outlet;

INSERT INTO "legacy_hospitality_records" (
    "id", "businessId", "recordType", "sourceId", "payload", "archivedAt"
)
SELECT gen_random_uuid(), outlet."businessId", 'OUTLET_HOURS', hours."id", to_jsonb(hours), CURRENT_TIMESTAMP
FROM "outlet_hours" AS hours
JOIN "outlets" AS outlet ON outlet."id" = hours."outletId";

INSERT INTO "legacy_hospitality_records" (
    "id", "businessId", "recordType", "sourceId", "payload", "archivedAt"
)
SELECT gen_random_uuid(), service."businessId", 'GUEST_SERVICE', service."id", to_jsonb(service), CURRENT_TIMESTAMP
FROM "guest_services" AS service;

INSERT INTO "legacy_hospitality_records" (
    "id", "businessId", "recordType", "sourceId", "payload", "archivedAt"
)
SELECT gen_random_uuid(), request."businessId", 'GUEST_REQUEST_OUTLET_REFERENCE',
       request."id", jsonb_build_object('outletId', request."outletId"), CURRENT_TIMESTAMP
FROM "guest_requests" AS request;

UPDATE "businesses" AS business
SET
    "phone" = COALESCE(business."phone", outlet."phone"),
    "email" = COALESCE(business."email", outlet."email"),
    "whatsapp" = COALESCE(business."whatsapp", outlet."whatsapp"),
    "website" = COALESCE(business."website", outlet."website"),
    "facebookUrl" = COALESCE(business."facebookUrl", outlet."facebookUrl"),
    "instagramUrl" = COALESCE(business."instagramUrl", outlet."instagramUrl"),
    "tiktokUrl" = COALESCE(business."tiktokUrl", outlet."tiktokUrl"),
    "addressEn" = COALESCE(business."addressEn", outlet."addressEn"),
    "addressAm" = COALESCE(business."addressAm", outlet."addressAm"),
    "openingHoursText" = COALESCE(business."openingHoursText", outlet."openingHoursText"),
    "coverImageUrl" = COALESCE(business."coverImageUrl", outlet."coverImageUrl"),
    "timeZone" = outlet."timeZone"
FROM "outlets" AS outlet
WHERE outlet."businessId" = business."id"
  AND outlet."isDefault" = true;

ALTER TABLE "menus" DROP CONSTRAINT "menus_outletId_businessId_fkey";
ALTER TABLE "guest_requests" DROP CONSTRAINT "guest_requests_outletId_businessId_fkey";

DROP INDEX "menus_businessId_outletId_isActive_sortOrder_idx";
DROP INDEX "guest_requests_outletId_status_createdAt_idx";

ALTER TABLE "menus" DROP COLUMN "outletId";
ALTER TABLE "guest_requests" DROP COLUMN "outletId";

CREATE INDEX "menus_businessId_isActive_sortOrder_idx"
ON "menus"("businessId", "isActive", "sortOrder");

DROP TABLE "guest_services";
DROP TABLE "outlet_hours";
DROP TABLE "outlets";

DROP TYPE "GuestServiceType";
DROP TYPE "OutletType";
