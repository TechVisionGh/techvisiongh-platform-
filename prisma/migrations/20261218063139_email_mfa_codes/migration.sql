-- AlterTable
ALTER TABLE `Session` ADD COLUMN `emailCodeAttempts` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `emailCodeExpires` DATETIME(3) NULL,
    ADD COLUMN `emailCodeHash` VARCHAR(64) NULL,
    ADD COLUMN `emailCodeSentAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `User` ADD COLUMN `mfaMethod` VARCHAR(10) NOT NULL DEFAULT 'totp';
