-- CreateEnum
CREATE TYPE "AssetFieldKind" AS ENUM ('TEXT', 'NUMBER', 'BOOLEAN', 'SELECT');

-- AlterEnum
ALTER TYPE "Permission" ADD VALUE 'ASSET_TYPE_MANAGE';

-- AlterTable: add customFields, keep the four hardcoded columns until the data is moved
ALTER TABLE "PhysicalAsset" ADD COLUMN "customFields" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "AssetTypeFieldDef" (
    "id" TEXT NOT NULL,
    "assetType" "AssetType" NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "AssetFieldKind" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "options" JSONB NOT NULL DEFAULT '[]',
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetTypeFieldDef_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssetTypeFieldDef_assetType_key_key" ON "AssetTypeFieldDef"("assetType", "key");

-- CreateIndex
CREATE INDEX "AssetTypeFieldDef_assetType_order_idx" ON "AssetTypeFieldDef"("assetType", "order");

-- Seed the four previously hardcoded type-specific fields so the form keeps working
INSERT INTO "AssetTypeFieldDef" ("id", "assetType", "key", "label", "kind", "required", "options", "order", "updatedAt") VALUES
    (gen_random_uuid(), 'MONITOR', 'monitorTouch', 'Tactile', 'BOOLEAN', false, '[]'::jsonb, 0, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'PHONE', 'phoneFactory', 'Téléphone d''usine', 'BOOLEAN', false, '[]'::jsonb, 0, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'CAMERA', 'cameraUsage', 'Usage', 'SELECT', true,
        '[{"value":"SECURITY","label":"Sécurité"},{"value":"OPERATIONS","label":"Opérations"}]'::jsonb,
        0, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'SECURITY_MODULE', 'securityDoor', 'Porte (numéro)', 'NUMBER', true, '[]'::jsonb, 0, CURRENT_TIMESTAMP);

-- Move existing values into customFields before dropping the columns
UPDATE "PhysicalAsset"
SET "customFields" = "customFields" || jsonb_build_object('monitorTouch', "monitorTouch")
WHERE "monitorTouch" IS NOT NULL;

UPDATE "PhysicalAsset"
SET "customFields" = "customFields" || jsonb_build_object('phoneFactory', "phoneFactory")
WHERE "phoneFactory" IS NOT NULL;

UPDATE "PhysicalAsset"
SET "customFields" = "customFields" || jsonb_build_object('cameraUsage', "cameraUsage"::text)
WHERE "cameraUsage" IS NOT NULL;

UPDATE "PhysicalAsset"
SET "customFields" = "customFields" || jsonb_build_object('securityDoor', "securityDoor")
WHERE "securityDoor" IS NOT NULL;

-- AlterTable: drop the now-empty hardcoded columns
ALTER TABLE "PhysicalAsset" DROP COLUMN "monitorTouch";
ALTER TABLE "PhysicalAsset" DROP COLUMN "phoneFactory";
ALTER TABLE "PhysicalAsset" DROP COLUMN "cameraUsage";
ALTER TABLE "PhysicalAsset" DROP COLUMN "securityDoor";

-- DropEnum: CameraUsage is no longer referenced anywhere in the schema
DROP TYPE "CameraUsage";
