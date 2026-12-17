-- CreateTable
CREATE TABLE `WebVital` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(8) NOT NULL,
    `value` DOUBLE NOT NULL,
    `path` VARCHAR(255) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WebVital_name_createdAt_idx`(`name`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
