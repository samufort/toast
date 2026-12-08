-- AlterTable: AssetTask — due date + last completion timestamp
ALTER TABLE "AssetTask"
    ADD COLUMN "dueDate" DATE,
    ADD COLUMN "lastDoneAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "AssetTask_active_status_dueDate_idx" ON "AssetTask"("active", "status", "dueDate");

-- Backfill: existing recurring tasks that are still scheduled get their first
-- due date computed from creation + one recurrence period, so they show up in
-- the task list instead of having no deadline.
UPDATE "AssetTask"
SET "dueDate" = (
    "createdAt"::date + (
        CASE "recurrenceUnit"
            WHEN 'DAY'   THEN make_interval(days   => "recurrenceInterval")
            WHEN 'WEEK'  THEN make_interval(weeks  => "recurrenceInterval")
            WHEN 'MONTH' THEN make_interval(months => "recurrenceInterval")
            WHEN 'YEAR'  THEN make_interval(years  => "recurrenceInterval")
        END
    )
)::date
WHERE "recurrenceInterval" IS NOT NULL
  AND "recurrenceUnit" IS NOT NULL
  AND "status" = 'SCHEDULED';

-- Backfill: tasks already marked DONE take their last TASK_DONE history row as lastDoneAt.
UPDATE "AssetTask" t
SET "lastDoneAt" = h.last_done
FROM (
    SELECT "taskId", max("createdAt") AS last_done
    FROM "AssetHistory"
    WHERE "action" = 'TASK_DONE' AND "taskId" IS NOT NULL
    GROUP BY "taskId"
) AS h
WHERE h."taskId" = t.id;
