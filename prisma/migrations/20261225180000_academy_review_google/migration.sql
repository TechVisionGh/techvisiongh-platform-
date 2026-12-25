-- AlterTable
ALTER TABLE `CourseLesson` ADD COLUMN `aiDraft` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `Course` ADD COLUMN `examDraft` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `User` ADD COLUMN `googleSub` VARCHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `User_googleSub_key` ON `User`(`googleSub`);
