-- AlterTable
ALTER TABLE `PaylockAgency` ADD COLUMN `emailVerifiedAt` DATETIME(3) NULL,
    ADD COLUMN `selfSignup` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `webhookSecret` JSON NULL,
    ADD COLUMN `webhookUrl` VARCHAR(500) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `PaylockSite` ADD COLUMN `codeCheckedAt` DATETIME(3) NULL,
    ADD COLUMN `codeMissingSince` DATETIME(3) NULL,
    ADD COLUMN `firstSeenAt` DATETIME(3) NULL,
    ADD COLUMN `lastSeenAt` DATETIME(3) NULL,
    ADD COLUMN `lastState` VARCHAR(191) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `PaylockFeePayment` (
    `id` VARCHAR(191) NOT NULL,
    `agencyId` VARCHAR(191) NOT NULL,
    `providerRef` VARCHAR(120) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `months` INTEGER NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `confirmedAt` DATETIME(3) NULL,

    UNIQUE INDEX `PaylockFeePayment_providerRef_key`(`providerRef`),
    INDEX `PaylockFeePayment_agencyId_idx`(`agencyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PaylockFeePayment` ADD CONSTRAINT `PaylockFeePayment_agencyId_fkey` FOREIGN KEY (`agencyId`) REFERENCES `PaylockAgency`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

