-- AlterTable
ALTER TABLE `subscriptions`
    ADD COLUMN `snapToken` TEXT NULL,
    ADD COLUMN `redirectUrl` TEXT NULL,
    ADD COLUMN `expiresAt` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `subscriptions_status_expiresAt_idx` ON `subscriptions`(`status`, `expiresAt`);
