-- AlterEnum: task-level permissions
ALTER TYPE "Permission" ADD VALUE 'TASK_READ_OWN';
ALTER TYPE "Permission" ADD VALUE 'TASK_READ_ALL';
ALTER TYPE "Permission" ADD VALUE 'TASK_ASSIGN';
ALTER TYPE "Permission" ADD VALUE 'TASK_MANAGE';

-- AlterEnum: audit action for (re)assignment
ALTER TYPE "AssetHistoryAction" ADD VALUE 'TASK_ASSIGNED';

-- AlterTable: AssetTask.assigneeId → User (nullable, SetNull on user delete)
ALTER TABLE "AssetTask" ADD COLUMN "assigneeId" TEXT;

CREATE INDEX "AssetTask_assigneeId_idx" ON "AssetTask"("assigneeId");

ALTER TABLE "AssetTask"
    ADD CONSTRAINT "AssetTask_assigneeId_fkey"
    FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
