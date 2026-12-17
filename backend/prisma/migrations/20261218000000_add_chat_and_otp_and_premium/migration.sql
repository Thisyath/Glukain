-- AlterTable
ALTER TABLE `audit_logs` ADD COLUMN `actorRole` ENUM('PATIENT', 'ADMIN') NULL,
    ADD COLUMN `reason` VARCHAR(255) NULL,
    ADD COLUMN `targetUserId` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `chat_messages` ADD COLUMN `conversationId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `email_tokens` ADD COLUMN `attempts` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `role` ENUM('PATIENT', 'ADMIN') NOT NULL DEFAULT 'PATIENT';

-- CreateTable
CREATE TABLE `chat_conversations` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(120) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `chat_conversations_userId_updatedAt_idx`(`userId`, `updatedAt` DESC),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `audit_logs_targetUserId_createdAt_idx` ON `audit_logs`(`targetUserId`, `createdAt` DESC);

-- CreateIndex
CREATE INDEX `chat_messages_conversationId_createdAt_idx` ON `chat_messages`(`conversationId`, `createdAt`);

-- AddForeignKey
ALTER TABLE `chat_conversations` ADD CONSTRAINT `chat_conversations_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `chat_messages` ADD CONSTRAINT `chat_messages_conversationId_fkey` FOREIGN KEY (`conversationId`) REFERENCES `chat_conversations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
