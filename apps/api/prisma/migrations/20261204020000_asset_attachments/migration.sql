-- AlterEnum: audit actions for attachments
ALTER TYPE "AssetHistoryAction" ADD VALUE 'ATTACHMENT_ADDED';
ALTER TYPE "AssetHistoryAction" ADD VALUE 'ATTACHMENT_REMOVED';

-- CreateTable
CREATE TABLE "AssetAttachment" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssetAttachment_storageKey_key" ON "AssetAttachment"("storageKey");
CREATE INDEX "AssetAttachment_assetId_createdAt_idx" ON "AssetAttachment"("assetId", "createdAt" DESC);
CREATE INDEX "AssetAttachment_uploadedById_idx" ON "AssetAttachment"("uploadedById");

-- AddForeignKey
ALTER TABLE "AssetAttachment"
    ADD CONSTRAINT "AssetAttachment_assetId_fkey"
    FOREIGN KEY ("assetId") REFERENCES "PhysicalAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AssetAttachment"
    ADD CONSTRAINT "AssetAttachment_uploadedById_fkey"
    FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
