-- CreateEnum
CREATE TYPE "AssetType" AS ENUM ('COMPUTER', 'MONITOR', 'PHONE', 'SWITCH', 'WIFI_TRANSMITTER', 'BATTERY', 'RECORDER', 'CAMERA', 'SECURITY_MODULE', 'FIREWALL', 'ROUTER', 'SERVER', 'TELEVISION', 'TABLET', 'SCANNER', 'PAPER_PRINTER', 'LABEL_PRINTER');

-- CreateEnum
CREATE TYPE "OwnerType" AS ENUM ('EMPLOYEE', 'SECTOR');

-- CreateEnum
CREATE TYPE "Sector" AS ENUM ('RECEPTION', 'PREPARATION_BAS', 'PREPARATION_HAUT', 'MONTAGE_PORTE', 'MONTAGE_FENETRES', 'MONTAGE_OB_PP', 'PEINTURE', 'SPECIAUX', 'EXPEDITION', 'ENTRETIEN', 'EXTERIEUR_BATIMENT_GARAGE', 'INFORMATIQUE_BUREAU', 'ROTOX');

-- CreateEnum
CREATE TYPE "CameraUsage" AS ENUM ('SECURITY', 'OPERATIONS');

-- CreateTable
CREATE TABLE "PhysicalAsset" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "type" "AssetType" NOT NULL,
    "brand" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "purchaseDate" DATE NOT NULL,
    "supplier" TEXT NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "ownerType" "OwnerType" NOT NULL,
    "ownerEmployee" TEXT,
    "ownerSector" "Sector",
    "warrantyEndDate" DATE,
    "prextraInvoice" TEXT,
    "serialNumber" TEXT,
    "label" TEXT,
    "monitorTouch" BOOLEAN,
    "phoneFactory" BOOLEAN,
    "cameraUsage" "CameraUsage",
    "securityDoor" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhysicalAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PhysicalAsset_identifier_key" ON "PhysicalAsset"("identifier");

-- CreateIndex
CREATE INDEX "PhysicalAsset_active_idx" ON "PhysicalAsset"("active");

-- CreateIndex
CREATE INDEX "PhysicalAsset_type_idx" ON "PhysicalAsset"("type");

-- CreateIndex
CREATE INDEX "PhysicalAsset_active_type_idx" ON "PhysicalAsset"("active", "type");

-- CreateIndex
CREATE INDEX "PhysicalAsset_ownerSector_idx" ON "PhysicalAsset"("ownerSector");
