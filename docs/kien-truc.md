# Thiết kế

## Hệ cơ sở tri thức

Luật nằm trong bảng `Rule`, admin sửa được trên web và có hiệu lực ngay ở lần tìm kiếm kế tiếp. Có ba loại:

| Loại | Vế THEN | Tác dụng |
| --- | --- | --- |
| `INFER` | `assert` | Thêm sự kiện mới, ví dụ có trẻ em và người lớn tuổi thì là nhóm nhiều thế hệ |
| `HARD` | `require` | Loại căn không đạt |
| `SOFT` | `prefer` | Cộng điểm theo trọng số |

Quy trình một lần tìm kiếm:

1. Biểu mẫu tìm kiếm trở thành các sự kiện ban đầu.
2. Bộ suy diễn tiến lặp chu trình so khớp, chọn luật, thực thi cho tới khi không còn luật nào khớp. Khi nhiều luật cùng khớp, chọn theo độ ưu tiên, rồi luật cụ thể hơn, rồi theo mã.
3. CSDL loại những căn sai lựa chọn của khách hoặc đã kín lịch.
4. Luật cứng loại tiếp. Nếu loại hết, hệ thống nới các luật suy ra và nói rõ căn chưa đạt điểm nào. Lựa chọn khách tự bấm không bao giờ bị nới.
5. Điểm = tổng (trọng số × mức thỏa mãn) / tổng trọng số × 100. Luật có `tolerance` cho điểm một phần khi gần đạt.

Mỗi luật chạy tối đa một lần và sự kiện đã có không bị ghi đè, nên bộ suy diễn luôn dừng và lựa chọn của khách luôn thắng kết luận của luật.

Bộ suy diễn được viết riêng thay vì dùng `json-rules-engine`, để kiểm soát được thứ tự luật, ghi lại vết suy luận và trình bày được thuật toán khi bảo vệ.

## Thay đổi tiêu chí lọc

Mọi tiêu chí nằm trong mảng `CRITERIA` ở `apps/api/src/search/criteria.ts`. Thêm, bớt hay đổi tên hiển thị một mục thì API, truy vấn CSDL và biểu mẫu trên web tự đổi theo. Ví dụ thêm diện tích tối thiểu:

    { key: 'minArea', label: 'Diện tích từ (m²)', section: FILTER, kind: 'number', min: 10, max: 1000, step: 10,
      filter: { field: 'areaM2', op: 'gte', because: 'Đủ diện tích bạn chọn' } },

- Có `filter` thì căn không đạt bị loại. Không có `filter` thì tiêu chí chỉ là sự kiện cho hệ luật.
- `key` cũng là tên sự kiện dùng trong luật. Bỏ một tiêu chí mà còn luật nhắc tới nó thì trang Bộ luật sẽ báo.
- `field` phải là thuộc tính có trong `PROPERTY_FIELDS`. Thuộc tính hoàn toàn mới thì thêm cột ở `schema.prisma`, thêm vào `PROPERTY_FIELDS` và phần tạo `candidate` trong `search.service.ts`.
- Tiện ích là dữ liệu trong bảng `Amenity`, thêm một dòng là hiện trên bộ lọc.

## Thay giao diện

Phong cách trẻ trung, tông xanh ngọc. Mọi màu, phông chữ và kiểu nút nằm ở đầu `apps/web/app/globals.css`, đổi ở đó là cả web đổi theo.

- Mảng lớn dùng `turquoise`, `pale`, `aqua`, `cadet`, chữ bên trên luôn là `ink`. Nút và liên kết dùng `sea`, đậm hơn bảng màu gốc để chữ trắng đạt tương phản 4,5:1.
- Màu san hô `go` chỉ dành cho bước chính của khách: tìm nhà, chọn ngày, đặt phòng, đặt cọc.
- Chiều sâu có ba bậc bóng đổ `shadow-low`, `shadow-mid`, `shadow-high`. Nền `water` dùng cho đầu trang, `depths` cho phần sẫm, `lift` cho thẻ bấm được.
- Tên thương hiệu, thông tin liên hệ, liên kết mạng xã hội và các dòng ưu đãi nằm ở `apps/web/lib/site.ts`. Thông tin liên hệ hiện là mẫu; điền thật xong thì đổi `sample` thành `false`. Logo ở `components/logo.tsx`, biểu tượng thẻ trình duyệt ở `app/icon.svg`.
- Nền động ở `components/motion-bg.tsx`, chuyển động theo cuộn là các class `rise`, `settle`, `far`, `near` trong `globals.css`. Cả hai tắt khi người dùng bấm "Tắt chuyển động" hoặc máy bật giảm chuyển động.
- Không dùng ô chọn và ô ngày mặc định của trình duyệt. Dùng `Select`, `DateRange`, `Count` trong `components`, và `ask` trong `lib/ask.ts` thay cho `confirm()`.
- Các thẻ tâm trạng ở trang chủ khai báo trong `components/moods.tsx`. Số căn và căn hợp nhất lấy từ API.
- Khách chỉ nhận lý do bằng lời. API chỉ gửi mã luật, điểm và vết suy diễn khi người tìm là quản trị viên.
- Ảnh các căn mẫu lấy từ Unsplash để minh họa, khai báo ở `apps/api/src/seed/data.ts`.

Web chỉ gọi API qua `/api`, không chứa quy tắc nghiệp vụ. Có thể viết lại toàn bộ `apps/web` hoặc làm ứng dụng di động mà không sửa API. `GET /api/search/criteria` trả về mọi thứ cần để dựng biểu mẫu tìm kiếm, và mỗi đơn đặt phòng trả về sẵn danh sách `actions` mà người xem được phép bấm.

## Chống đặt trùng

Đơn đặt và lịch chủ nhà khóa cùng nằm trong bảng `Occupancy`. PostgreSQL có ràng buộc `EXCLUDE` không cho hai khoảng ngày của một căn giao nhau, nên hai người bấm đặt cùng lúc thì chỉ một người thành công. Ngày trả phòng không tính là đêm đã chiếm.

## Trạng thái đơn

    PENDING_DEPOSIT -> DEPOSIT_PAID -> CONFIRMED -> CHECKED_IN -> COMPLETED
          |                 |              |
          |                 +---- hủy -----+--> REFUND_PENDING -> REFUNDED
          +-> EXPIRED (quá hạn cọc)        +--> CANCELLED (không phải hoàn tiền)
          +-> CANCELLED

- Đơn giữ chỗ 15 phút (`DEPOSIT_HOLD_MINUTES`).
- Khách hủy trước từ 7 ngày hoàn đủ cọc, từ 3 tới 6 ngày hoàn một nửa, dưới 3 ngày không hoàn. Chủ nhà hoặc admin hủy thì hoàn đủ. Mức này nằm ở `refundFor` trong `state-machine.ts`.
- Tiền cọc tới sau khi đơn đã hết hạn thì đơn chuyển sang chờ hoàn tiền.
- Đánh dấu đã hoàn tiền là thao tác ghi sổ của admin, hệ thống không tự chuyển tiền.

## Đăng nhập

Mật khẩu băm bằng scrypt. Phiên đăng nhập là JWT 12 giờ trong cookie `httpOnly`. Mọi API đều cần đăng nhập trừ khi gắn `@Public()`, và quyền được đọc lại từ CSDL ở mỗi yêu cầu.

## Giới hạn hiện tại

- Thanh toán là cổng giả lập, API từ chối khởi động với cổng này khi `NODE_ENV=production`. Thêm VNPay bằng một lớp `PaymentProvider` mới và một webhook kiểm tra chữ ký.
- Ảnh và video nhập bằng đường dẫn https, chưa có tải file lên.
- Khoảng cách là đường chim bay. Chọn điểm trung tâm từ danh sách, chưa có bản đồ.
- Chấm điểm chạy trong bộ nhớ sau khi CSDL lọc, hợp với quy mô vài nghìn căn.
- Chưa có xác minh email, quên mật khẩu và gửi thông báo.
- `npm audit` báo 4 cảnh báo mức cao ở `effect` và `mysql2`. Cả hai đi theo công cụ dòng lệnh Prisma 7, API không gọi tới chúng khi chạy. Bản sửa cần chuyển sang Prisma 8, là thay đổi lớn.
