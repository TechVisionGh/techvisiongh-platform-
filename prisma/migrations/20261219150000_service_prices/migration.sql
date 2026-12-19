-- Optional starting prices for services. Empty priceFrom means no price is shown.
ALTER TABLE `Service` ADD COLUMN `priceFrom` INTEGER NULL,
    ADD COLUMN `priceCurrency` VARCHAR(191) NOT NULL DEFAULT 'GHS',
    ADD COLUMN `priceNote` VARCHAR(191) NOT NULL DEFAULT '';
