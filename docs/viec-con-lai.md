# Việc còn lại

Ghi lúc 17:20 ngày 26/12/2026. Bản trước nằm ở `main` và đã có trên GitHub. Giao diện trang khách theo mẫu VivaStay nằm ở nhánh `giao-dien-vivastay`, chưa gộp vào `main`, chưa đưa lên GitHub.

Đã chạy được: tìm kiếm bằng hệ chuyên gia, chi tiết căn, đặt phòng, đặt cọc qua cổng giả lập, hủy và hoàn tiền, đánh giá, hoa hồng, quảng cáo, đối soát, nhật ký, nhập từ Excel, sao lưu và phục hồi, theme sáng và tối. Kiểm thử phần máy chủ đạt 93 trên 93 (`npm test`).

## Cần bạn quyết định

| Việc | Đang tạm đặt | Đổi ở đâu |
| --- | --- | --- |
| Tỷ lệ hoa hồng | 10% tiền phòng, không tính phí dọn dẹp, có mức riêng cho từng chủ nhà | Quản trị, trang Hoa hồng |
| Giá quảng cáo | 7 ngày 199.000 ₫, 14 ngày 349.000 ₫, 30 ngày 599.000 ₫ | Quản trị, trang Quảng cáo |
| Hoàn cọc khi khách hủy | Trước 7 ngày hoàn đủ, từ 3 đến 6 ngày hoàn một nửa, muộn hơn không hoàn | `refundFor` trong `apps/api/src/bookings/state-machine.ts`, và các câu nói về chính sách trên web |
| Tên và logo | Hiên Sóng, giữ khi đổi sang mẫu VivaStay. Có đổi theo chủ sở hữu không? | `apps/web/lib/site.ts`, `apps/web/components/logo.tsx` |
| Thông tin liên hệ ở chân trang | Số điện thoại, email, địa chỉ mẫu | `apps/web/lib/site.ts`, điền xong đổi `sample` thành `false` |
| Số điện thoại chủ nhà | Khách thấy ngay khi có đơn, kể cả lúc chưa đặt cọc | Nên chỉ hiện sau khi đặt cọc, để hai bên không giao dịch ngoài web và làm mất hoa hồng |

## Cần có trước khi nhận tiền thật

- **Khóa VNPay.** Đăng ký tài khoản thử tại https://sandbox.vnpayment.vn/devreg/, điền `VNPAY_TMN_CODE` và `VNPAY_HASH_SECRET` vào tệp `.env`, đổi `PAYMENT_PROVIDER=vnpay`. Đừng gửi hai mã này qua chat và đừng đưa `.env` lên git. Phần VNPay viết theo tài liệu 2.1.0 và chỉ mới kiểm thử bằng dữ liệu tự tạo, chưa nối với VNPay lần nào.
- VNPay báo kết quả bằng cách gọi vào máy chủ, nên web cần một địa chỉ công khai có HTTPS.
- Hoàn tiền cho khách và chuyển tiền cho chủ nhà vẫn làm bằng tay, hệ thống chỉ ghi sổ.

## Chưa làm

- Luật có nhiều điều kiện, luật loại căn và luật suy ra vẫn phải sửa bằng JSON. Luật cộng điểm thường gặp đã có biểu mẫu.
- Nhật ký có lưu nội dung luật trước và sau khi sửa, nhưng trang Nhật ký mới chỉ cho biết phần nào đã đổi.
- Ảnh HEIC từ iPhone và liên kết Google Maps rút gọn (`maps.app.goo.gl`) chưa đọc được. Đổi ảnh sang JPG, và dán tọa độ thay cho liên kết.
- Video chỉ nhận liên kết tới tệp `.mp4`, chưa tải tệp lên được.
- Xác minh email, quên mật khẩu, gửi thông báo khi đơn đổi trạng thái.
- Bản đồ để chọn vị trí và tìm quanh một điểm.
- Đưa web lên máy chủ thật.

## Chưa kiểm tra

- Giao diện đã xem kỹ trên Edge ở cỡ điện thoại, máy tính bảng và máy tính, và xem các trang chính trên Firefox 156. Chưa thử trên Safari và điện thoại thật.
- Có một lần chạy kiểm thử, thư viện `pg` cảnh báo hai truy vấn chạy cùng lúc trên một kết nối. Kết quả kiểm thử vẫn đúng, chưa tìm ra chỗ gây cảnh báo.
- Tốc độ khi có vài nghìn căn thật.
- Lúc 03:40 ngày 26/12, phần web của `npm run dev` (cổng 3000) tự tắt sau hơn hai giờ rưỡi chạy, đúng lúc đang được mở bằng hai trình duyệt để kiểm tra, không để lại lỗi trong nhật ký. Chạy lại rồi mở đúng các trang đó thì không tắt nữa, nên chưa biết nguyên nhân. Nếu gặp lại: bấm Ctrl+C ở cửa sổ đang chạy, chạy lại `npm run dev`, và giữ lại dòng cuối hiện trong cửa sổ đó. `scripts/dev.mjs` hiện chưa tự mở lại phần web khi nó tắt.

## Dữ liệu thử còn trong máy

- Cơ sở dữ liệu đang dùng có 16 căn mẫu và hai đơn thử: `HS7JQ57QYC` (đã xác nhận), `HSMXD6L2AK` (chờ hoàn tiền). Vì hai đơn này mà các trang Tổng quan, Hoa hồng và Dòng tiền có số không phải của khách thật. Sổ giao dịch không cho xóa, nên muốn bắt đầu sạch phải tạo lại cơ sở dữ liệu trước khi nhập căn thật. Hiện chưa có lệnh sẵn cho việc này.
- Cơ sở dữ liệu `homestay_xem` là bản riêng để chụp thử giao diện, xóa lúc nào cũng được.

## Nên làm tiếp theo thứ tự này

1. Chạy `npm run db:backup`.
2. Thêm hai hoặc ba căn thật bằng biểu mẫu, theo [them-du-lieu.md](them-du-lieu.md).
3. Mở Quản trị, trang Hệ chuyên gia, xem 9 tình huống chuẩn còn đạt và các căn thật có được xếp hợp lý không.
4. Nhập phần còn lại bằng Excel, rồi ẩn các căn mẫu.
5. Chốt các mục ở bảng đầu trang, sau đó thử VNPay sandbox.
6. Duyệt giao diện mới, rồi gộp `giao-dien-vivastay` vào `main` và đưa lên GitHub.
