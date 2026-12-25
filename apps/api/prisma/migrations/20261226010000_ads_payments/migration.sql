ALTER TYPE "PaymentKind" ADD VALUE 'AD';
-- Tiền đã nhận nhưng đơn đã được trả trước đó, phải hoàn lại
ALTER TYPE "PaymentStatus" ADD VALUE 'NEEDS_REFUND';
CREATE TYPE "AdStatus" AS ENUM ('PENDING', 'ACTIVE', 'STOPPED');

CREATE TABLE "AdPackage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdPackage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AdPackage_values" CHECK ("days" BETWEEN 1 AND 365 AND "price" > 0)
);
CREATE TABLE "AdOrder" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "days" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "status" "AdStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "startAt" TIMESTAMP(3),
    "endAt" TIMESTAMP(3),
    "refundAmount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AdOrder_values" CHECK ("days" > 0 AND "price" > 0 AND "refundAmount" BETWEEN 0 AND "price"),
    CONSTRAINT "AdOrder_period" CHECK ("status" = 'PENDING' OR ("startAt" IS NOT NULL AND "endAt" >= "startAt"))
);
CREATE UNIQUE INDEX "AdOrder_code_key" ON "AdOrder"("code");
CREATE INDEX "AdOrder_hostId_createdAt_idx" ON "AdOrder"("hostId", "createdAt");
CREATE INDEX "AdOrder_propertyId_endAt_idx" ON "AdOrder"("propertyId", "endAt");
CREATE INDEX "AdOrder_status_endAt_idx" ON "AdOrder"("status", "endAt");
ALTER TABLE "AdOrder" ADD CONSTRAINT "AdOrder_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AdOrder" ADD CONSTRAINT "AdOrder_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AdOrder" ADD CONSTRAINT "AdOrder_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "AdPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Payment" ALTER COLUMN "bookingId" DROP NOT NULL, ADD COLUMN "adOrderId" TEXT, ADD COLUMN "gatewayRef" TEXT;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_adOrderId_fkey" FOREIGN KEY ("adOrderId") REFERENCES "AdOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_target" CHECK (num_nonnulls("bookingId", "adOrderId") = 1);
CREATE INDEX "Payment_adOrderId_idx" ON "Payment"("adOrderId");
CREATE INDEX "Payment_settledAt_idx" ON "Payment"("settledAt");

-- Mỗi lần mở cổng là một giao dịch với mã riêng, nhưng mỗi đơn chỉ có tối đa một giao dịch thu tiền thành công.
DROP INDEX "Payment_one_deposit";
CREATE UNIQUE INDEX "Payment_one_deposit" ON "Payment" ("bookingId") WHERE "kind" = 'DEPOSIT' AND "status" = 'SUCCEEDED';
CREATE UNIQUE INDEX "Payment_one_ad" ON "Payment" ("adOrderId") WHERE "kind" <> 'REFUND' AND "status" = 'SUCCEEDED';

ALTER TABLE "Settlement" ADD COLUMN "payable" BIGINT NOT NULL DEFAULT 0, ADD COLUMN "voidedAt" TIMESTAMP(3);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "detail" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Sổ giao dịch và nhật ký chỉ được ghi thêm. CSDL tự chặn, kể cả khi mã chương trình có lỗi.
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Bảng % chỉ được ghi thêm', TG_TABLE_NAME; END $$;
CREATE TRIGGER "AuditLog_append_only" BEFORE UPDATE OR DELETE ON "AuditLog" FOR EACH ROW EXECUTE FUNCTION forbid_change();
CREATE TRIGGER "Payment_no_delete" BEFORE DELETE ON "Payment" FOR EACH ROW EXECUTE FUNCTION forbid_change();

CREATE FUNCTION guard_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."status"::text IN ('SUCCEEDED', 'NEEDS_REFUND') THEN
    RAISE EXCEPTION 'Giao dịch đã ghi nhận thì không sửa được';
  END IF;
  IF (NEW."amount", NEW."kind", NEW."providerRef", NEW."bookingId", NEW."adOrderId") IS DISTINCT FROM (OLD."amount", OLD."kind", OLD."providerRef", OLD."bookingId", OLD."adOrderId") THEN
    RAISE EXCEPTION 'Không được đổi số tiền hoặc đơn của giao dịch';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "Payment_guard" BEFORE UPDATE ON "Payment" FOR EACH ROW EXECUTE FUNCTION guard_payment();
