-- AlterTable
ALTER TABLE `Business` ADD COLUMN `appSummary` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `appUrl` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `directory` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `gallery` JSON NULL,
    ADD COLUMN `supportUrl` VARCHAR(191) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `Enquiry` ADD COLUMN `deliveryInfo` TEXT NOT NULL DEFAULT '',
    ADD COLUMN `kind` VARCHAR(191) NOT NULL DEFAULT 'detailed';

-- AlterTable
ALTER TABLE `Product` ADD COLUMN `autoPublish` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `directory` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `distribution` VARCHAR(191) NOT NULL DEFAULT 'standalone',
    ADD COLUMN `gallery` JSON NULL,
    ADD COLUMN `includedIn` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `lastSyncAt` DATETIME(3) NULL,
    ADD COLUMN `logoAlt` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `logoUrl` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `storeListingLabel` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `storeListingUrl` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `transcript` TEXT NOT NULL DEFAULT '',
    ADD COLUMN `videoUrl` VARCHAR(191) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `Project` ADD COLUMN `confidential` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `decisions` TEXT NOT NULL DEFAULT '',
    ADD COLUMN `directory` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `logoAlt` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `logoUrl` VARCHAR(191) NOT NULL DEFAULT '',
    ADD COLUMN `relatedServices` JSON NULL,
    ADD COLUMN `requirements` TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `Release` ADD COLUMN `osSupport` VARCHAR(191) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `Media` (
    `id` VARCHAR(191) NOT NULL,
    `stored` VARCHAR(191) NOT NULL,
    `original` VARCHAR(191) NOT NULL,
    `alt` VARCHAR(191) NOT NULL DEFAULT '',
    `mime` VARCHAR(191) NOT NULL,
    `size` INTEGER NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Media_stored_key`(`stored`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Lesson` (
    `id` VARCHAR(191) NOT NULL,
    `courseSlug` VARCHAR(191) NOT NULL,
    `position` INTEGER NOT NULL DEFAULT 0,
    `title` VARCHAR(191) NOT NULL,
    `body` LONGTEXT NOT NULL,
    `videoUrl` VARCHAR(191) NOT NULL DEFAULT '',
    `transcript` TEXT NOT NULL DEFAULT '',
    `fileUrl` VARCHAR(191) NOT NULL DEFAULT '',
    `fileLabel` VARCHAR(191) NOT NULL DEFAULT '',
    `published` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Lesson_courseSlug_position_idx`(`courseSlug`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Invoice` (
    `id` VARCHAR(191) NOT NULL,
    `enquiryId` VARCHAR(191) NOT NULL,
    `number` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'GHS',
    `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dueAt` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'issued',
    `notes` TEXT NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Invoice_number_key`(`number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `invoiceId` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `paidAt` DATETIME(3) NOT NULL,
    `method` VARCHAR(191) NOT NULL DEFAULT '',
    `reference` VARCHAR(191) NOT NULL DEFAULT '',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Message` (
    `id` VARCHAR(191) NOT NULL,
    `enquiryId` VARCHAR(191) NULL,
    `ticketId` VARCHAR(191) NULL,
    `fromClient` BOOLEAN NOT NULL,
    `authorName` VARCHAR(191) NOT NULL,
    `body` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Message_enquiryId_idx`(`enquiryId`),
    INDEX `Message_ticketId_idx`(`ticketId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ClientDocument` (
    `id` VARCHAR(191) NOT NULL,
    `enquiryId` VARCHAR(191) NOT NULL,
    `stored` VARCHAR(191) NOT NULL,
    `original` VARCHAR(191) NOT NULL,
    `size` INTEGER NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `fromClient` BOOLEAN NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ClientDocument_stored_key`(`stored`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Ticket` (
    `id` VARCHAR(191) NOT NULL,
    `reference` VARCHAR(191) NOT NULL,
    `clientUserId` VARCHAR(191) NOT NULL,
    `enquiryRef` VARCHAR(191) NOT NULL DEFAULT '',
    `kind` VARCHAR(191) NOT NULL DEFAULT 'support',
    `subject` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'open',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Ticket_reference_key`(`reference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `Enquiry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `Enquiry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Message` ADD CONSTRAINT `Message_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `Ticket`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClientDocument` ADD CONSTRAINT `ClientDocument_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `Enquiry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Ticket` ADD CONSTRAINT `Ticket_clientUserId_fkey` FOREIGN KEY (`clientUserId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
