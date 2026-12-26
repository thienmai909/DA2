-- Nhiều căn thật không công bố diện tích, nên cho phép để trống
ALTER TABLE "Property" ALTER COLUMN "areaM2" DROP NOT NULL;
