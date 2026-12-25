# Hiên Sóng: tìm và đặt homestay, villa nguyên căn

Đồ án 2. Bộ lọc nâng cao dùng hệ cơ sở tri thức (luật IF-THEN, suy diễn tiến), có chấm điểm và giải thích.

## Chạy lần đầu

Cần Node.js 22.18 trở lên (hoặc 24.11 trở lên) và PostgreSQL 17 hoặc 18 đã cài trên máy.

    npm install
    npm run setup
    npm run dev

Mở http://localhost:3000. `npm run setup` tạo file `.env` với mật khẩu ngẫu nhiên, dựng một cụm PostgreSQL riêng trong `.pgdata` ở cổng 5433 và nạp dữ liệu mẫu. Nó không đụng tới dịch vụ PostgreSQL có sẵn trên máy.

Nếu máy không cài PostgreSQL: chép `.env.example` thành `.env`, đổi các mật khẩu, chạy `docker compose up -d` rồi `npm run setup`. Cách này chưa được chạy thử.

## Tài khoản mẫu

| Vai trò | Email |
| --- | --- |
| Khách | khach@example.com |
| Chủ nhà | chunha@example.com, chunha2@example.com |
| Admin | admin@example.com |

Mật khẩu chung là giá trị `SEED_PASSWORD` trong file `.env` trên máy bạn.

## Lệnh thường dùng

| Lệnh | Tác dụng |
| --- | --- |
| `npm run dev` | Chạy CSDL, API (4000) và web (3000) |
| `npm test` | Kiểm thử trên CSDL riêng `homestay_test` |
| `npm run build` | Biên dịch cả hai ứng dụng |
| `npm run db:backup` | Sao lưu dữ liệu và ảnh vào `backups` |
| `npm run db:backups` | Liệt kê các bản sao lưu |
| `npm run db:restore -- <tên bản>` | Đưa dữ liệu về một bản sao lưu |
| `npm run db:stop` | Tắt CSDL của dự án |

CSDL vẫn chạy nền sau khi tắt `npm run dev`, dùng `npm run db:stop` để tắt hẳn.

## Cấu trúc

    apps/api/src/knowledge   Bộ suy diễn, chấm điểm, kiểm tra luật (không phụ thuộc framework)
    apps/api/src/search      Tìm kiếm và API quản lý luật
    apps/api/src/bookings    Đặt phòng, máy trạng thái, hoàn cọc
    apps/api/src/payments    Cổng giả lập, VNPay, sổ giao dịch
    apps/api/src/commission  Hoa hồng và đối soát với chủ nhà
    apps/api/src/ads         Gói quảng cáo và căn được tài trợ
    apps/api/src/admin       Quản trị: căn nhà, nhập từ Excel, chủ nhà, tiện ích, nhật ký
    apps/api/src/properties  Căn nhà, lịch trống, khóa lịch, duyệt căn
    apps/api/src/reviews     Đánh giá
    apps/api/prisma          Mô hình dữ liệu và migration
    apps/web                 Giao diện Next.js

Muốn đổi tiêu chí lọc, sửa một file: `apps/api/src/search/criteria.ts`.

Cách thêm căn nhà thật, nhập từ Excel, thêm tiện ích và luật: [docs/them-du-lieu.md](docs/them-du-lieu.md).

Giải thích thiết kế nằm ở [docs/kien-truc.md](docs/kien-truc.md). Việc chưa làm và những điều cần quyết định nằm ở [docs/viec-con-lai.md](docs/viec-con-lai.md).

## Đưa lên GitHub

`.gitignore` đã loại `.env`, `.pgdata` và `node_modules`. Đừng đưa `.env` lên GitHub vì có mật khẩu và khóa đăng nhập.
