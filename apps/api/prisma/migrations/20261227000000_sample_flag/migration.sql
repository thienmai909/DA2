-- Đánh dấu căn mẫu để ẩn được cả loạt mà không phải xóa
ALTER TABLE "Property" ADD COLUMN "isSample" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Property" SET "isSample" = true
WHERE "hostId" IN (SELECT "id" FROM "User" WHERE "email" IN ('chunha@example.com', 'chunha2@example.com'))
  AND "title" IN ('Villa Đồi Thông Sương Sớm', 'Nhà Gỗ Bên Hồ', 'Homestay Vườn Hồng', 'Villa Nắng Cao Nguyên', 'Gác Mái Cho Hai Người', 'Villa Sóng Xanh', 'Villa Gia Đình Bãi Sau', 'Nhà Phố Gần Biển', 'Villa Tiệc Hồ Bơi', 'Villa Cầu Rồng', 'Homestay Biển Mỹ An', 'Nhà Vườn Sơn Trà', 'Villa Làm Việc Từ Xa', 'Nhà Sàn Bản Mây', 'Villa Thung Lũng', 'Homestay Ruộng Bậc Thang');
