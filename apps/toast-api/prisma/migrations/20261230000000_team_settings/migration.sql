-- AlterTable: team settings
ALTER TABLE "Team"
    ADD COLUMN "managerId" TEXT,
    ADD COLUMN "memberSelfAssign" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "showAssetInCalendar" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "defaultOwnerType" "OwnerType";

CREATE INDEX "Team_managerId_idx" ON "Team"("managerId");

ALTER TABLE "Team" ADD CONSTRAINT "Team_managerId_fkey"
    FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable: team members (many-to-many)
CREATE TABLE "_TeamMembers" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_TeamMembers_AB_pkey" PRIMARY KEY ("A","B")
);

CREATE INDEX "_TeamMembers_B_index" ON "_TeamMembers"("B");

ALTER TABLE "_TeamMembers" ADD CONSTRAINT "_TeamMembers_A_fkey"
    FOREIGN KEY ("A") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_TeamMembers" ADD CONSTRAINT "_TeamMembers_B_fkey"
    FOREIGN KEY ("B") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: assets belong to a team
ALTER TABLE "PhysicalAsset" ADD COLUMN "teamId" TEXT;
ALTER TABLE "SoftwareAsset" ADD COLUMN "teamId" TEXT;

CREATE INDEX "PhysicalAsset_teamId_idx" ON "PhysicalAsset"("teamId");
CREATE INDEX "SoftwareAsset_teamId_idx" ON "SoftwareAsset"("teamId");

ALTER TABLE "PhysicalAsset" ADD CONSTRAINT "PhysicalAsset_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SoftwareAsset" ADD CONSTRAINT "SoftwareAsset_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: until now Toast was used by IT only, so every existing asset goes to
-- the TI team (seeded by 20260618010000). If that team was renamed or deleted
-- nothing matches and the assets stay without a team ("Sans équipe" filter).
UPDATE "PhysicalAsset" SET "teamId" = t."id" FROM "Team" t WHERE t."name" = 'TI';
UPDATE "SoftwareAsset" SET "teamId" = t."id" FROM "Team" t WHERE t."name" = 'TI';
