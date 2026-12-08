-- AlterTable: per-seat purchase date, price and licence key
ALTER TABLE "SoftwareInstallation"
    ADD COLUMN "purchaseDate" DATE,
    ADD COLUMN "priceCents" INTEGER,
    ADD COLUMN "licenseKey" TEXT;
