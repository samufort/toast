-- Capture existing enum values as text so we can drop the enum before
-- creating the table of the same name.
ALTER TABLE "PhysicalAsset" ADD COLUMN "_type_legacy" TEXT;
UPDATE "PhysicalAsset" SET "_type_legacy" = "type"::text;

ALTER TABLE "AssetTypeFieldDef" ADD COLUMN "_assetType_legacy" TEXT;
UPDATE "AssetTypeFieldDef" SET "_assetType_legacy" = "assetType"::text;

-- Drop the old enum columns + indexes, then the enum itself.
DROP INDEX "PhysicalAsset_type_idx";
DROP INDEX "PhysicalAsset_active_type_idx";
DROP INDEX "AssetTypeFieldDef_assetType_key_key";
DROP INDEX "AssetTypeFieldDef_assetType_order_idx";
ALTER TABLE "PhysicalAsset" DROP COLUMN "type";
ALTER TABLE "AssetTypeFieldDef" DROP COLUMN "assetType";
DROP TYPE "AssetType";

-- CreateTable: the new AssetType is now safe to declare.
CREATE TABLE "AssetType" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetType_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AssetType_key_key" ON "AssetType"("key");
CREATE INDEX "AssetType_order_idx" ON "AssetType"("order");

-- Seed: one row per former enum value, preserving the labels + display order.
INSERT INTO "AssetType" ("id", "key", "label", "order", "updatedAt") VALUES
    (gen_random_uuid(), 'COMPUTER',         'Ordinateur',           0,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'MONITOR',          'Écran',                1,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'PHONE',            'Téléphone',            2,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'SWITCH',           'Switch',               3,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'WIFI_TRANSMITTER', 'Transmetteur WiFi',    4,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'BATTERY',          'Batterie',             5,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'RECORDER',         'Enregistreur',         6,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'CAMERA',           'Caméra',               7,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'SECURITY_MODULE',  'Module de sécurité',   8,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'FIREWALL',         'Pare-Feu',             9,  CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'ROUTER',           'Routeur',              10, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'SERVER',           'Serveur',              11, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'TELEVISION',       'Téléviseur',           12, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'TABLET',           'Tablette',             13, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'SCANNER',          'Scanneur',             14, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'PAPER_PRINTER',    'Imprimante papier',    15, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'LABEL_PRINTER',    'Imprimante étiquette', 16, CURRENT_TIMESTAMP);

-- PhysicalAsset.type → typeId FK
ALTER TABLE "PhysicalAsset" ADD COLUMN "typeId" TEXT;
UPDATE "PhysicalAsset" pa
SET "typeId" = at.id
FROM "AssetType" at
WHERE at.key = pa."_type_legacy";
ALTER TABLE "PhysicalAsset" ALTER COLUMN "typeId" SET NOT NULL;
ALTER TABLE "PhysicalAsset" ADD CONSTRAINT "PhysicalAsset_typeId_fkey"
    FOREIGN KEY ("typeId") REFERENCES "AssetType"("id") ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE "PhysicalAsset" DROP COLUMN "_type_legacy";

-- AssetTypeFieldDef.assetType → assetTypeId FK
ALTER TABLE "AssetTypeFieldDef" ADD COLUMN "assetTypeId" TEXT;
UPDATE "AssetTypeFieldDef" atfd
SET "assetTypeId" = at.id
FROM "AssetType" at
WHERE at.key = atfd."_assetType_legacy";
ALTER TABLE "AssetTypeFieldDef" ALTER COLUMN "assetTypeId" SET NOT NULL;
ALTER TABLE "AssetTypeFieldDef" ADD CONSTRAINT "AssetTypeFieldDef_assetTypeId_fkey"
    FOREIGN KEY ("assetTypeId") REFERENCES "AssetType"("id") ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE "AssetTypeFieldDef" DROP COLUMN "_assetType_legacy";

-- Recreate the by-type indexes.
CREATE INDEX "PhysicalAsset_typeId_idx" ON "PhysicalAsset"("typeId");
CREATE INDEX "PhysicalAsset_active_typeId_idx" ON "PhysicalAsset"("active", "typeId");
CREATE UNIQUE INDEX "AssetTypeFieldDef_assetTypeId_key_key" ON "AssetTypeFieldDef"("assetTypeId", "key");
CREATE INDEX "AssetTypeFieldDef_assetTypeId_order_idx" ON "AssetTypeFieldDef"("assetTypeId", "order");
