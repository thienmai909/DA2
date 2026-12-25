-- Hoa hồng web thu từ chủ nhà. Tỷ lệ lưu theo phần vạn: 1000 là 10%.
ALTER TABLE "User" ADD COLUMN "commissionBps" INTEGER;
-- Đơn tạo trước khi có hoa hồng giữ tỷ lệ 0, không thu ngược.
ALTER TABLE "Booking"
  ADD COLUMN "commissionBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "commissionAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "keptAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "earnedAt" TIMESTAMP(3),
  ADD COLUMN "settlementId" TEXT;

CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Settlement_hostId_createdAt_idx" ON "Settlement"("hostId", "createdAt");
CREATE INDEX "Booking_earnedAt_idx" ON "Booking"("earnedAt");
CREATE INDEX "Booking_settlementId_idx" ON "Booking"("settlementId");
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Viết tay: chặn tỷ lệ và số tiền vô lý ngay ở CSDL.
ALTER TABLE "User" ADD CONSTRAINT "User_commission" CHECK ("commissionBps" BETWEEN 0 AND 5000);
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_commission"
  CHECK ("commissionBps" BETWEEN 0 AND 5000 AND "commissionAmount" BETWEEN 0 AND "total" AND "keptAmount" BETWEEN 0 AND "depositAmount" AND ("settlementId" IS NULL OR "earnedAt" IS NOT NULL));
