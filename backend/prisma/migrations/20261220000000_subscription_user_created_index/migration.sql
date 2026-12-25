-- CreateIndex
CREATE INDEX `subscriptions_userId_createdAt_idx` ON `subscriptions`(`userId`, `createdAt` DESC);
