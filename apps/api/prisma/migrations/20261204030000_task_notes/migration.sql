-- AlterEnum
ALTER TYPE "AssetHistoryAction" ADD VALUE 'TASK_NOTE_ADDED';
ALTER TYPE "AssetHistoryAction" ADD VALUE 'TASK_NOTE_REMOVED';

-- CreateTable
CREATE TABLE "TaskNote" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "authorId" TEXT,
    "body" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskNote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskNoteAttachment" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskNoteAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskNote_taskId_createdAt_idx" ON "TaskNote"("taskId", "createdAt" DESC);
CREATE INDEX "TaskNote_authorId_idx" ON "TaskNote"("authorId");
CREATE UNIQUE INDEX "TaskNoteAttachment_storageKey_key" ON "TaskNoteAttachment"("storageKey");
CREATE INDEX "TaskNoteAttachment_noteId_idx" ON "TaskNoteAttachment"("noteId");

-- AddForeignKey
ALTER TABLE "TaskNote"
    ADD CONSTRAINT "TaskNote_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "AssetTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskNote"
    ADD CONSTRAINT "TaskNote_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TaskNoteAttachment"
    ADD CONSTRAINT "TaskNoteAttachment_noteId_fkey"
    FOREIGN KEY ("noteId") REFERENCES "TaskNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;
