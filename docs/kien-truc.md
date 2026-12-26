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

### Giữ hệ luật ổn định khi dữ liệu thay đổi

- `knowledge/validate.ts` chặn luật viết sai trước khi lưu. `knowledge/lint.ts` tìm luật hợp lệ nhưng đáng ngờ, ví dụ nhắc tới tiện ích không còn tồn tại.
- `knowledge/scenarios.ts` giữ 9 tình huống chuẩn có đáp án biết trước. Trang Hệ chuyên gia chạy lại chúng mỗi lần mở, rồi chạy tiếp trên các căn đang hiển thị để cho thấy căn nào đứng đầu.
- Thêm, sửa, xóa luật nằm chung giao dịch với dòng nhật ký, có nội dung trước và sau.
- Trên web, luật dạng "khách thế này thì cộng điểm cho căn có tiện ích kia" sửa bằng biểu mẫu. Luật nhiều điều kiện vẫn viết bằng JSON.

## Thay đổi tiêu chí lọc

Mọi tiêu chí nằm trong mảng `CRITERIA` ở `apps/api/src/search/criteria.ts`. Thêm, bớt hay đổi tên hiển thị một mục thì API, truy vấn CSDL và biểu mẫu trên web tự đổi theo. Ví dụ thêm diện tích tối thiểu:

    { key: 'minArea', label: 'Diện tích từ (m²)', section: FILTER, kind: 'number', min: 10, max: 1000, step: 10,
      filter: { field: 'areaM2', op: 'gte', because: 'Đủ diện tích bạn chọn' } },

- Có `filter` thì căn không đạt bị loại. Không có `filter` thì tiêu chí chỉ là sự kiện cho hệ luật.
- `key` cũng là tên sự kiện dùng trong luật. Bỏ một tiêu chí mà còn luật nhắc tới nó thì trang Bộ luật sẽ báo.
- `field` phải là thuộc tính có trong `PROPERTY_FIELDS`. Thuộc tính hoàn toàn mới thì thêm cột ở `schema.prisma`, thêm vào `PROPERTY_FIELDS` và phần tạo `candidate` trong `search.service.ts`.
- Tiện ích là dữ liệu trong bảng `Amenity`, thêm một dòng là hiện trên bộ lọc.

## Thay giao diện

Trang khách và trang quản trị dùng hai bộ màu, cùng nằm ở đầu `apps/web/app/globals.css`:

- Trang khách theo mẫu VivaStay: `components/frame.tsx` đặt thuộc tính `data-viva`, màu nằm ở các khối `:root:has([data-viva])`. Trang tìm nhà và so sánh có tông tím nhạt riêng (`data-viva='tim'`). Đầu trang ở `components/viva-header.tsx`.
- Trang quản trị và trang chủ nhà giữ tông xanh ngọc (`data-calm`), đầu trang ở `components/header.tsx`.
- Bộ lọc ở `components/filters.tsx` tự dựng theo danh mục của API, bấm là lọc ngay. Căn đang so sánh lưu ở máy khách, khóa `so-sanh`, xem `lib/compare.ts`.
- Bốn dịp đi, các nhóm căn nổi bật, bộ sưu tập và câu hỏi thường gặp khai báo ở đầu `app/(web)/page.tsx`. Đổi chính sách cọc hay hủy thì sửa cả câu trả lời ở đó.

Phông chữ dùng chung cho cả web, khai báo ở `app/layout.tsx`: Baloo 2 cho logo và tiêu đề (`h1`, `h2`), Tinos cho mọi chữ còn lại, Dancing Script chỉ cho câu mời ở trang chủ. Tinos cùng dáng với Times New Roman; đừng gọi thẳng tên Times New Roman vì Android tự thay bằng phông khác. Tên căn trong danh sách dùng class `name`. Ngôi sao dùng `Star` trong `components/ui.tsx`, không gõ ký tự ★ vì phông không có ký tự này.

Cả hai bộ đều có theme sáng và theme tối (`[data-theme='dark']`); lựa chọn của người dùng lưu ở `localStorage` với khóa `giao-dien`.

- Mảng lớn dùng `turquoise`, `pale`, `aqua`, `cadet`, chữ bên trên luôn là `ink`. Nút và liên kết dùng `sea`, đậm hơn bảng màu gốc để chữ trắng đạt tương phản 4,5:1.
- Màu san hô `go` chỉ dành cho bước chính của khách: tìm nhà, chọn ngày, đặt phòng, đặt cọc.
- Chiều sâu có ba bậc bóng đổ `shadow-low`, `shadow-mid`, `shadow-high`; `lift` cho thẻ bấm được.
- Tên thương hiệu, thông tin liên hệ, liên kết mạng xã hội và các dòng ưu đãi nằm ở `apps/web/lib/site.ts`. Thông tin liên hệ hiện là mẫu; điền thật xong thì đổi `sample` thành `false`. Logo ở `components/logo.tsx`, biểu tượng thẻ trình duyệt ở `app/icon.svg`.
- Mọi chuyển động tắt khi người dùng bấm "Tạm dừng" trên ảnh lớn ở trang chủ hoặc máy bật giảm chuyển động.
- Không dùng ô chọn và ô ngày mặc định của trình duyệt. Dùng `Select`, `DateRange`, `Count` trong `components`, và `ask` trong `lib/ask.ts` thay cho `confirm()`.
- Lỗi nhập liệu của mọi biểu mẫu do `components/valid.tsx` hiển thị bằng câu tiếng Việt, thay bong bóng mặc định của trình duyệt.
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

## Tiền

Mọi số tiền là số nguyên, tính bằng đồng, và do máy chủ tính. Số tiền phải trả không bao giờ lấy từ trình duyệt.

- **Hoa hồng** (`commission`): một tỷ lệ chung và tỷ lệ riêng cho từng chủ nhà. Đơn giữ tỷ lệ tại lúc đặt, nên đổi tỷ lệ không ảnh hưởng đơn cũ. Tính trên tiền phòng, không tính phí dọn dẹp, và ghi nhận khi đơn hoàn thành. Khách hủy muộn thì tính trên phần cọc giữ lại.
- **Đối soát**: admin đánh dấu theo tháng cho từng chủ nhà. Trình duyệt gửi kèm số tiền admin đang nhìn thấy; lệch với số hiện tại thì bị từ chối, để không đối soát nhầm đơn vừa phát sinh. Bấm nhầm thì hủy được, bản ghi cũ vẫn còn.
- **Quảng cáo** (`ads`): chủ nhà mua gói theo số ngày, quảng cáo chạy sau khi tiền được xác nhận. Tối đa hai căn tài trợ đứng đầu kết quả, chỉ khi căn đó khớp nhu cầu của khách, và luôn có nhãn "Tài trợ". Dừng giữa chừng thì hoàn theo số ngày trọn vẹn còn lại.
- **VNPay** (`payments/vnpay.ts`): viết theo tài liệu 2.1.0. Chỉ thông báo máy chủ gọi máy chủ (IPN) có chữ ký đúng mới làm thay đổi đơn; trang quay về của trình duyệt chỉ để hiển thị. Số tiền, mã giao dịch và trạng thái đều được đối chiếu với CSDL, gọi lặp không ghi hai lần.
- **Sổ và nhật ký**: PostgreSQL có trigger chặn sửa và xóa ở `AuditLog`, chặn xóa ở `Payment`. Giao dịch đã ghi nhận thì không sửa được, số tiền và đơn của giao dịch không đổi được.
- Việc hoàn tiền và chuyển tiền cho chủ nhà do người quản trị thực hiện bên ngoài, hệ thống chỉ ghi sổ.

## Đưa dữ liệu vào

`admin/columns.ts` là nơi duy nhất khai báo các cột của tệp Excel. Tệp mẫu, tệp xuất, phần kiểm tra và bảng hướng dẫn đều lấy từ đó. Xem trước và nhập thật chạy cùng một đoạn mã; lúc nhập, web so lại dấu vân tay của bản xem trước, nên dữ liệu vừa bị người khác sửa thì phải xem lại. Cách dùng ở [them-du-lieu.md](them-du-lieu.md).

Ảnh tải lên được mã hóa lại thành WebP, bỏ thông tin ẩn như vị trí chụp, và lưu ở thư mục `uploads` (không đưa lên git).

## Đăng nhập

Mật khẩu băm bằng scrypt. Phiên đăng nhập là JWT 12 giờ trong cookie `httpOnly`. Mọi API đều cần đăng nhập trừ khi gắn `@Public()`, và quyền được đọc lại từ CSDL ở mỗi yêu cầu.

## Giới hạn hiện tại

- Đang dùng cổng thanh toán giả lập, API từ chối khởi động với cổng này khi `NODE_ENV=production`. VNPay đã viết xong nhưng chưa thử với VNPay thật vì chưa có khóa.
- Video chỉ nhận liên kết https tới tệp `.mp4`, chưa tải tệp lên được.
- Khoảng cách là đường chim bay. Điểm trung tâm chọn từ danh sách có sẵn hoặc chọn trên bản đồ (địa chỉ trang ghi `place=vĩ độ,kinh độ`).
- Bản đồ dùng Leaflet, nền của OpenStreetMap, không cần khóa. Nền miễn phí chỉ hợp với lượng truy cập nhỏ và bắt buộc ghi nguồn; web đông khách thì đặt `NEXT_PUBLIC_MAP_TILES` sang nhà cung cấp có hợp đồng rồi dựng lại web. Tìm theo địa chỉ dùng Nominatim, chỉ gọi khi bấm nút. Mã ở `apps/web/components/map.tsx`, `homes-map.tsx`, `point-map.tsx`.
- Chấm điểm chạy trong bộ nhớ sau khi CSDL lọc, hợp với quy mô vài nghìn căn.
- Chưa có xác minh email, quên mật khẩu và gửi thông báo.
- `npm audit` báo 4 cảnh báo mức cao ở `effect` và `mysql2`. Cả hai đi theo công cụ dòng lệnh Prisma 7, API không gọi tới chúng khi chạy. Bản sửa cần chuyển sang Prisma 8, là thay đổi lớn.
