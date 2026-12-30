-- CreateEnum
CREATE TYPE "RecurrenceUnit" AS ENUM ('DAY', 'WEEK', 'MONTH', 'YEAR');

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Team_name_key" ON "Team"("name");

-- Seed: one team out of the gate so the dropdown is non-empty.
INSERT INTO "Team" ("id", "name", "updatedAt") VALUES
    (gen_random_uuid(), 'TI', CURRENT_TIMESTAMP);

-- AlterTable: AssetTypeTaskTemplate — replace free-text team + schedule with FK + structured recurrence
ALTER TABLE "AssetTypeTaskTemplate"
    ADD COLUMN "teamId" TEXT,
    ADD COLUMN "recurrenceInterval" INTEGER,
    ADD COLUMN "recurrenceUnit" "RecurrenceUnit";

-- Backfill teamId from any existing free-text team values (case-insensitive),
-- creating missing teams on the fly so we don't lose data.
INSERT INTO "Team" ("id", "name", "updatedAt")
SELECT gen_random_uuid(), DISTINCT_TEAM."team", CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT trim("team") AS "team"
    FROM "AssetTypeTaskTemplate"
    WHERE "team" IS NOT NULL AND trim("team") <> ''
) AS DISTINCT_TEAM
WHERE NOT EXISTS (
    SELECT 1 FROM "Team" WHERE lower("name") = lower(DISTINCT_TEAM."team")
);

UPDATE "AssetTypeTaskTemplate" atfd
SET "teamId" = t.id
FROM "Team" t
WHERE lower(t.name) = lower(trim(atfd."team"))
  AND atfd."team" IS NOT NULL
  AND trim(atfd."team") <> '';

ALTER TABLE "AssetTypeTaskTemplate" DROP COLUMN "team";
ALTER TABLE "AssetTypeTaskTemplate" DROP COLUMN "schedule";

CREATE INDEX "AssetTypeTaskTemplate_teamId_idx" ON "AssetTypeTaskTemplate"("teamId");

ALTER TABLE "AssetTypeTaskTemplate" ADD CONSTRAINT "AssetTypeTaskTemplate_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON UPDATE CASCADE ON DELETE RESTRICT;

-- AlterTable: AssetTask — same treatment
ALTER TABLE "AssetTask"
    ADD COLUMN "teamId" TEXT,
    ADD COLUMN "recurrenceInterval" INTEGER,
    ADD COLUMN "recurrenceUnit" "RecurrenceUnit";

INSERT INTO "Team" ("id", "name", "updatedAt")
SELECT gen_random_uuid(), DISTINCT_TEAM."team", CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT trim("team") AS "team"
    FROM "AssetTask"
    WHERE "team" IS NOT NULL AND trim("team") <> ''
) AS DISTINCT_TEAM
WHERE NOT EXISTS (
    SELECT 1 FROM "Team" WHERE lower("name") = lower(DISTINCT_TEAM."team")
);

UPDATE "AssetTask" at
SET "teamId" = t.id
FROM "Team" t
WHERE lower(t.name) = lower(trim(at."team"))
  AND at."team" IS NOT NULL
  AND trim(at."team") <> '';

ALTER TABLE "AssetTask" DROP COLUMN "team";
ALTER TABLE "AssetTask" DROP COLUMN "schedule";

CREATE INDEX "AssetTask_teamId_idx" ON "AssetTask"("teamId");

ALTER TABLE "AssetTask" ADD CONSTRAINT "AssetTask_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON UPDATE CASCADE ON DELETE RESTRICT;
