-- CreateTable
CREATE TABLE `PaylockAgency` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL DEFAULT '',
    `ownerUserId` VARCHAR(191) NULL,
    `plan` ENUM('MANAGED', 'OWN_GATEWAY') NOT NULL DEFAULT 'MANAGED',
    `gateway` VARCHAR(191) NOT NULL DEFAULT 'bridge',
    `gatewaySecrets` JSON NULL,
    `monthlyFee` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `feeCurrency` VARCHAR(191) NOT NULL DEFAULT 'GHS',
    `paidUntil` DATETIME(3) NULL,
    `apiKeyHash` VARCHAR(64) NULL,
    `apiKeyHint` VARCHAR(16) NOT NULL DEFAULT '',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PaylockAgency_slug_key`(`slug`),
    UNIQUE INDEX `PaylockAgency_apiKeyHash_key`(`apiKeyHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaylockFeeReminder` (
    `id` VARCHAR(191) NOT NULL,
    `agencyId` VARCHAR(191) NOT NULL,
    `periodEnd` DATETIME(3) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `channel` VARCHAR(191) NOT NULL,
    `ok` BOOLEAN NOT NULL DEFAULT false,
    `sentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PaylockFeeReminder_agencyId_periodEnd_kind_channel_key`(`agencyId`, `periodEnd`, `kind`, `channel`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaylockSubscriptionPayment` (
    `id` VARCHAR(191) NOT NULL,
    `agencyId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `months` INTEGER NOT NULL,
    `method` VARCHAR(191) NOT NULL DEFAULT '',
    `reference` VARCHAR(191) NOT NULL DEFAULT '',
    `coversTo` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PaylockSubscriptionPayment_agencyId_idx`(`agencyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaylockSite` (
    `id` VARCHAR(191) NOT NULL,
    `agencyId` VARCHAR(191) NOT NULL,
    `siteKey` VARCHAR(40) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `domain` VARCHAR(191) NOT NULL DEFAULT '',
    `clientName` VARCHAR(191) NOT NULL,
    `clientEmail` VARCHAR(191) NOT NULL DEFAULT '',
    `clientPhone` VARCHAR(191) NOT NULL DEFAULT '',
    `currency` VARCHAR(191) NOT NULL DEFAULT 'GHS',
    `warnDays` INTEGER NOT NULL DEFAULT 0,
    `graceDays` INTEGER NOT NULL DEFAULT 7,
    `override` ENUM('AUTO', 'FORCE_UNLOCK', 'FORCE_LOCK') NOT NULL DEFAULT 'AUTO',
    `credit` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `enquiryId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `PaylockSite_siteKey_key`(`siteKey`),
    INDEX `PaylockSite_agencyId_idx`(`agencyId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaylockInstalment` (
    `id` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `dueAt` DATETIME(3) NOT NULL,
    `paidAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PaylockInstalment_siteId_dueAt_idx`(`siteId`, `dueAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaylockPayment` (
    `id` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `instalmentId` VARCHAR(191) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `providerRef` VARCHAR(120) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'pending',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `confirmedAt` DATETIME(3) NULL,

    UNIQUE INDEX `PaylockPayment_providerRef_key`(`providerRef`),
    INDEX `PaylockPayment_siteId_idx`(`siteId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaylockReminder` (
    `id` VARCHAR(191) NOT NULL,
    `siteId` VARCHAR(191) NOT NULL,
    `instalmentId` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `channel` VARCHAR(191) NOT NULL,
    `ok` BOOLEAN NOT NULL DEFAULT false,
    `sentAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PaylockReminder_instalmentId_kind_channel_key`(`instalmentId`, `kind`, `channel`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PaylockFeeReminder` ADD CONSTRAINT `PaylockFeeReminder_agencyId_fkey` FOREIGN KEY (`agencyId`) REFERENCES `PaylockAgency`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaylockSubscriptionPayment` ADD CONSTRAINT `PaylockSubscriptionPayment_agencyId_fkey` FOREIGN KEY (`agencyId`) REFERENCES `PaylockAgency`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaylockSite` ADD CONSTRAINT `PaylockSite_agencyId_fkey` FOREIGN KEY (`agencyId`) REFERENCES `PaylockAgency`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaylockInstalment` ADD CONSTRAINT `PaylockInstalment_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `PaylockSite`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaylockPayment` ADD CONSTRAINT `PaylockPayment_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `PaylockSite`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaylockPayment` ADD CONSTRAINT `PaylockPayment_instalmentId_fkey` FOREIGN KEY (`instalmentId`) REFERENCES `PaylockInstalment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PaylockReminder` ADD CONSTRAINT `PaylockReminder_siteId_fkey` FOREIGN KEY (`siteId`) REFERENCES `PaylockSite`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

