-- AlterEnum
ALTER TYPE "SoftwareHistoryAction" ADD VALUE 'RENEWED';

-- AlterTable: licence term + auto-renewal
ALTER TABLE "SoftwareAsset"
    ADD COLUMN "renewalInterval" INTEGER,
    ADD COLUMN "renewalUnit" "RecurrenceUnit",
    ADD COLUMN "autoRenew" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: seats go to people (device becomes optional)
ALTER TABLE "SoftwareInstallation"
    ADD COLUMN "assigneeName" TEXT,
    ALTER COLUMN "physicalAssetId" DROP NOT NULL;

CREATE INDEX "SoftwareInstallation_softwareAssetId_assigneeName_idx" ON "SoftwareInstallation"("softwareAssetId", "assigneeName");

-- Backfill: seats on employee-owned devices inherit the device owner as the person.
UPDATE "SoftwareInstallation" i
SET "assigneeName" = a."ownerEmployee"
FROM "PhysicalAsset" a
WHERE a.id = i."physicalAssetId"
  AND i."assigneeName" IS NULL
  AND a."ownerType" = 'EMPLOYEE'
  AND a."ownerEmployee" IS NOT NULL;
