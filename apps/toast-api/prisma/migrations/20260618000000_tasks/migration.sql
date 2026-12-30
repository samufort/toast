-- CreateEnum
CREATE TYPE "AssetTaskStatus" AS ENUM ('SCHEDULED', 'DONE', 'CANCELLED');

-- AlterEnum: add the three TASK_* values to AssetHistoryAction
ALTER TYPE "AssetHistoryAction" ADD VALUE 'TASK_SCHEDULED';
ALTER TYPE "AssetHistoryAction" ADD VALUE 'TASK_DONE';
ALTER TYPE "AssetHistoryAction" ADD VALUE 'TASK_CANCELLED';

-- CreateTable: task template, defined per AssetType
CREATE TABLE "AssetTypeTaskTemplate" (
    "id" TEXT NOT NULL,
    "assetTypeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "team" TEXT,
    "schedule" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetTypeTaskTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AssetTypeTaskTemplate_assetTypeId_name_key"
    ON "AssetTypeTaskTemplate"("assetTypeId", "name");
CREATE INDEX "AssetTypeTaskTemplate_assetTypeId_order_idx"
    ON "AssetTypeTaskTemplate"("assetTypeId", "order");

ALTER TABLE "AssetTypeTaskTemplate" ADD CONSTRAINT "AssetTypeTaskTemplate_assetTypeId_fkey"
    FOREIGN KEY ("assetTypeId") REFERENCES "AssetType"("id") ON UPDATE CASCADE ON DELETE CASCADE;

-- CreateTable: an active task on a specific PhysicalAsset
CREATE TABLE "AssetTask" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "templateId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "team" TEXT,
    "schedule" TEXT,
    "status" "AssetTaskStatus" NOT NULL DEFAULT 'SCHEDULED',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetTask_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AssetTask_assetId_active_idx" ON "AssetTask"("assetId", "active");
CREATE INDEX "AssetTask_templateId_idx" ON "AssetTask"("templateId");
CREATE INDEX "AssetTask_status_idx" ON "AssetTask"("status");

ALTER TABLE "AssetTask" ADD CONSTRAINT "AssetTask_assetId_fkey"
    FOREIGN KEY ("assetId") REFERENCES "PhysicalAsset"("id") ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE "AssetTask" ADD CONSTRAINT "AssetTask_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "AssetTypeTaskTemplate"("id") ON UPDATE CASCADE ON DELETE SET NULL;

-- AlterTable: AssetHistory carries taskId + notes for TASK_* rows
ALTER TABLE "AssetHistory" ADD COLUMN "taskId" TEXT;
ALTER TABLE "AssetHistory" ADD COLUMN "notes" TEXT;

CREATE INDEX "AssetHistory_taskId_idx" ON "AssetHistory"("taskId");

ALTER TABLE "AssetHistory" ADD CONSTRAINT "AssetHistory_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "AssetTask"("id") ON UPDATE CASCADE ON DELETE SET NULL;
