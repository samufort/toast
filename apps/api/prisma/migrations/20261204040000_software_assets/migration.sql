-- AlterEnum: permissions for the new resource family
ALTER TYPE "Permission" ADD VALUE 'SOFTWARE_ASSET_READ';
ALTER TYPE "Permission" ADD VALUE 'SOFTWARE_ASSET_MANAGE';

-- CreateEnum
CREATE TYPE "SoftwareCategory" AS ENUM ('OPERATING_SYSTEM', 'OFFICE_SUITE', 'CAD_ENGINEERING', 'ERP_BUSINESS', 'SECURITY', 'BACKUP_INFRASTRUCTURE', 'COMMUNICATION', 'DEVELOPMENT', 'UTILITY', 'OTHER');
CREATE TYPE "LicenseType" AS ENUM ('PERPETUAL', 'SUBSCRIPTION', 'OEM', 'FREE', 'TRIAL');
CREATE TYPE "BillingPeriod" AS ENUM ('ONE_TIME', 'MONTHLY', 'YEARLY');
CREATE TYPE "SoftwareHistoryAction" AS ENUM ('CREATED', 'UPDATED', 'DEACTIVATED', 'REACTIVATED', 'INSTALLATION_ADDED', 'INSTALLATION_REMOVED', 'ATTACHMENT_ADDED', 'ATTACHMENT_REMOVED');

-- CreateTable
CREATE TABLE "SoftwareAsset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,
    "version" TEXT,
    "category" "SoftwareCategory" NOT NULL,
    "licenseType" "LicenseType" NOT NULL,
    "seats" INTEGER,
    "licenseKey" TEXT,
    "purchaseDate" DATE,
    "expiryDate" DATE,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "billingPeriod" "BillingPeriod" NOT NULL DEFAULT 'ONE_TIME',
    "supplier" TEXT,
    "prextraInvoice" TEXT,
    "ownerType" "OwnerType",
    "ownerEmployee" TEXT,
    "ownerSector" "Sector",
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SoftwareAsset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SoftwareInstallation" (
    "id" TEXT NOT NULL,
    "softwareAssetId" TEXT NOT NULL,
    "physicalAssetId" TEXT NOT NULL,
    "installedAt" DATE,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SoftwareInstallation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SoftwareAssetHistory" (
    "id" TEXT NOT NULL,
    "softwareAssetId" TEXT NOT NULL,
    "actorId" TEXT,
    "action" "SoftwareHistoryAction" NOT NULL,
    "changes" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SoftwareAssetHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SoftwareAsset_active_idx" ON "SoftwareAsset"("active");
CREATE INDEX "SoftwareAsset_category_idx" ON "SoftwareAsset"("category");
CREATE INDEX "SoftwareAsset_licenseType_idx" ON "SoftwareAsset"("licenseType");
CREATE INDEX "SoftwareAsset_expiryDate_idx" ON "SoftwareAsset"("expiryDate");
CREATE INDEX "SoftwareAsset_name_idx" ON "SoftwareAsset"("name");
CREATE UNIQUE INDEX "SoftwareInstallation_softwareAssetId_physicalAssetId_key" ON "SoftwareInstallation"("softwareAssetId", "physicalAssetId");
CREATE INDEX "SoftwareInstallation_physicalAssetId_idx" ON "SoftwareInstallation"("physicalAssetId");
CREATE INDEX "SoftwareAssetHistory_softwareAssetId_createdAt_idx" ON "SoftwareAssetHistory"("softwareAssetId", "createdAt" DESC);
CREATE INDEX "SoftwareAssetHistory_actorId_idx" ON "SoftwareAssetHistory"("actorId");

-- AddForeignKey
ALTER TABLE "SoftwareAsset" ADD CONSTRAINT "SoftwareAsset_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SoftwareInstallation" ADD CONSTRAINT "SoftwareInstallation_softwareAssetId_fkey" FOREIGN KEY ("softwareAssetId") REFERENCES "SoftwareAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SoftwareInstallation" ADD CONSTRAINT "SoftwareInstallation_physicalAssetId_fkey" FOREIGN KEY ("physicalAssetId") REFERENCES "PhysicalAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SoftwareAssetHistory" ADD CONSTRAINT "SoftwareAssetHistory_softwareAssetId_fkey" FOREIGN KEY ("softwareAssetId") REFERENCES "SoftwareAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SoftwareAssetHistory" ADD CONSTRAINT "SoftwareAssetHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable: AssetAttachment can now belong to a SoftwareAsset instead of a PhysicalAsset
ALTER TABLE "AssetAttachment" ALTER COLUMN "assetId" DROP NOT NULL;
ALTER TABLE "AssetAttachment" ADD COLUMN "softwareAssetId" TEXT;
CREATE INDEX "AssetAttachment_softwareAssetId_createdAt_idx" ON "AssetAttachment"("softwareAssetId", "createdAt" DESC);
ALTER TABLE "AssetAttachment" ADD CONSTRAINT "AssetAttachment_softwareAssetId_fkey" FOREIGN KEY ("softwareAssetId") REFERENCES "SoftwareAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
