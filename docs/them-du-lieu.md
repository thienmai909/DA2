# Thêm dữ liệu thật vào web

Tài liệu này dành cho người quản trị. Làm theo thứ tự từ trên xuống thì mỗi bước đều có sẵn thứ mà bước sau cần.

| Việc | Vào đâu |
| --- | --- |
| Thêm vài căn | Quản trị, **Căn nhà**, nút **Thêm căn** |
| Thêm hoặc sửa nhiều căn một lúc | Quản trị, **Nhập từ Excel** |
| Tạo tài khoản cho chủ nhà | Quản trị, **Chủ nhà** |
| Thêm một tiện ích chưa có | Quản trị, **Tiện ích** |
| Xem hệ chuyên gia còn chạy đúng không | Quản trị, **Hệ chuyên gia** |

## 1. Chuẩn bị

1. Chạy web và mở http://localhost:3000

       npm run dev

2. Đăng nhập bằng `admin@example.com`. Mật khẩu là giá trị `SEED_PASSWORD` trong tệp `.env` trên máy bạn.
3. Sao lưu trước khi thêm nhiều dữ liệu. Lệnh này chép toàn bộ dữ liệu và ảnh đã tải lên vào thư mục `backups`.

       npm run db:backup

4. Vào **Quản trị, Hệ chuyên gia**. Trang phải báo "Hệ chuyên gia đang chạy ổn" và đạt đủ các tình huống chuẩn. Đây là mốc để so sánh sau khi thêm dữ liệu.

## 2. Tạo tài khoản chủ nhà

Mỗi căn phải thuộc về một chủ nhà, vì đơn đặt phòng, hoa hồng và tiền chuyển đều tính theo chủ nhà.

1. Vào **Quản trị, Chủ nhà**, bấm **Thêm chủ nhà**.
2. Nhập họ tên, email và mật khẩu tạm từ 8 ký tự. Số điện thoại không bắt buộc, nhưng nên có: khách đặt phòng xem được số này trong trang chi tiết đơn.
3. Gửi email và mật khẩu tạm riêng cho chủ nhà.

Gõ sai thì bấm **Sửa** ở dòng của chủ nhà. Tài khoản chưa có căn và chưa có giao dịch nào thì xóa được.

Nếu mọi căn đều của bạn thì chỉ cần một tài khoản. Chủ nhà của một căn không đổi được sau khi tạo, nên hãy chọn đúng từ đầu.

## 3. Cách một: thêm từng căn

Vào **Quản trị, Căn nhà, Thêm căn**. Biểu mẫu chia thành sáu phần: thông tin chính, vị trí, sức chứa, giá, tiện ích, ảnh và video. Ô nào sai sẽ có dòng chữ đỏ ngay bên dưới.

- **Tọa độ.** Chạm lên bản đồ để đặt ghim vào căn nhà, kéo ghim để chỉnh, ô tọa độ tự điền. Nút **Tìm theo địa chỉ** đưa ghim tới gần đúng chỗ, nhớ kiểm tra lại. Cách khác: mở Google Maps, bấm chuột phải vào đúng vị trí căn nhà, bấm dòng số đầu tiên để chép rồi dán vào ô. Dán liên kết Google Maps đầy đủ cũng được, liên kết rút gọn thì không. Hệ chuyên gia và mục "Khoảng cách" của bộ lọc dùng tọa độ này.
- **Liên kết Google Maps.** Không bắt buộc. Dán liên kết lấy từ nút Chia sẻ của địa điểm, kể cả liên kết rút gọn, thì nút ở trang chi tiết mở đúng địa điểm có tên đó. Để trống thì khách được chỉ đường theo tọa độ.
- **Tiện ích.** Hãy chọn đủ. Đây là phần ảnh hưởng nhiều nhất tới việc căn có được gợi ý hay không.
- **Ảnh.** Kéo thả nhiều ảnh cùng lúc. Ảnh đầu tiên là ảnh đại diện, kéo để đổi thứ tự.
- **Viết giúp.** Điền xong tên, nơi, số phòng và tiện ích rồi bấm **Viết giúp từ thông tin đã điền** dưới ô Mô tả để có sẵn vài câu, sau đó viết thêm.
- **Bản nháp.** Đang điền mà lỡ đóng trang thì lần sau mở lại vẫn còn, kể cả ảnh đã tải xong.
- **Căn gần giống nhau.** Trong danh sách căn, bấm **Nhân bản**. Mọi thông tin được chép sang, trừ tên và ảnh.
- **Trùng tên.** Hai căn cùng thành phố không được cùng tên, không phân biệt dấu và chữ hoa. Biểu mẫu và Excel dùng chung quy tắc này.
- **Cho khách thấy ngay.** Đang chọn thì căn hiện trên web ngay khi lưu. Bỏ chọn thì căn nằm ở mục Chờ duyệt.

## 4. Cách hai: nhập từ Excel

Dùng cách này khi có từ khoảng mười căn trở lên, hoặc khi dữ liệu đã nằm trong Excel.

1. Vào **Quản trị, Nhập từ Excel**, bấm **Tải tệp mẫu**. Tệp có bốn trang tính: Căn nhà (điền ở đây), Hướng dẫn, Tiện ích, Chủ nhà.
2. Điền mỗi căn một dòng. Giữ nguyên dòng tiêu đề, thứ tự cột không quan trọng.
3. Chọn tệp. Web đọc thử và cho xem trước từng dòng: thêm mới, sửa, bỏ qua hay có lỗi. **Lúc này chưa có gì thay đổi.**
4. Có dòng lỗi thì sửa trong Excel, lưu lại, chọn tệp lần nữa. Hoặc đánh dấu **Bỏ qua dòng có lỗi** để nhập các dòng đúng trước.
5. Chọn có cho khách thấy ngay hay không, rồi bấm nút thêm.

Mỗi lần nhập tối đa 2.000 dòng và 5 MB, nhận tệp `.xlsx` và `.csv`. Nhập lại cùng một tệp không tạo căn trùng: căn cùng tên trong cùng thành phố được bỏ qua.

### Các cột

| Cột | Cần | Cách điền | Ví dụ |
| --- | --- | --- | --- |
| Mã căn | Không bắt buộc | Để trống khi thêm căn mới. Khi sửa căn đã có, giữ nguyên mã lấy từ tệp xuất ra. | (để trống) |
| Tên căn | Bắt buộc | Từ 5 đến 120 ký tự. Hai căn cùng tên trong một thành phố bị coi là trùng. | Villa Đồi Thông |
| Loại nhà | Bắt buộc | Homestay hoặc Villa | Villa |
| Email chủ nhà | Bắt buộc | Email của tài khoản chủ nhà đã có trên web. Xem trang tính Chủ nhà. | chunha@example.com |
| Thành phố | Bắt buộc | Tên thành phố hoặc điểm du lịch. "Da Lat", "TP. Đà Lạt" đều được đưa về "Đà Lạt". | Đà Lạt |
| Địa chỉ | Bắt buộc | Từ 5 đến 200 ký tự | 12 Trần Hưng Đạo, Phường 3 |
| Tọa độ | Bắt buộc | Trong Google Maps, bấm chuột phải vào vị trí căn nhà rồi bấm dòng số đầu tiên để chép. Vĩ độ đứng trước. | 11.93200, 108.43000 |
| Liên kết Google Maps | Không bắt buộc | Để khách được chỉ đường tới đúng địa điểm có tên. Trong Google Maps, mở căn nhà, bấm Chia sẻ rồi sao chép liên kết. Khi sửa căn, ghi "không" để bỏ liên kết cũ. | https://maps.app.goo.gl/AbCd1234 |
| Phòng ngủ | Bắt buộc | Từ 1 đến 30 | 5 |
| Số giường | Bắt buộc | Từ 1 đến 60 | 7 |
| Phòng tắm | Bắt buộc | Từ 1 đến 30 | 4 |
| Số khách tối đa | Bắt buộc | Từ 1 đến 60 | 14 |
| Diện tích (m²) | Không bắt buộc | Từ 10 đến 10.000. Chưa biết thì để trống, web ghi "Chưa rõ diện tích". Khi sửa căn, ghi "không" để bỏ diện tích cũ. | 320 |
| Giá ngày thường | Bắt buộc | Giá cả căn cho một đêm, tính bằng đồng. Từ 50.000 đến 30.000.000. | 3.200.000 |
| Giá cuối tuần | Không bắt buộc | Giá đêm thứ Sáu và thứ Bảy. Để trống thì dùng giá ngày thường. Khi sửa căn, ghi "không" để bỏ giá cuối tuần. | 3.900.000 |
| Phí dọn dẹp | Không bắt buộc | Thu một lần mỗi đơn. Để trống là 0. | 300.000 |
| Tiền cọc (%) | Không bắt buộc | Từ 10 đến 100. Để trống là 30. | 30 |
| Tiện ích | Nên có | Tên hoặc mã tiện ích, cách nhau bằng dấu phẩy. Hệ chuyên gia dựa vào cột này để gợi ý, nên hãy điền đủ. Xem trang tính Tiện ích. | Bể bơi, Khu nướng BBQ, Wifi |
| Mô tả | Bắt buộc | Từ 20 đến 5.000 ký tự | Nhà nằm trên đồi thông, cách hồ Xuân Hương 10 phút đi xe... |
| Ảnh | Nên có | Liên kết https tới tệp ảnh, mỗi liên kết một dòng trong ô (Alt + Enter). Ảnh đầu là ảnh đại diện. Chưa có liên kết thì để trống rồi tải ảnh từ máy lên trong trang sửa căn. | https://example.com/anh-1.jpg |
| Ảnh 360 | Không bắt buộc | Liên kết https tới ảnh 360 độ, ảnh rộng gấp đôi chiều cao | (để trống) |
| Video | Không bắt buộc | Liên kết https tới tệp video .mp4 | (để trống) |

### Sửa giá một căn

Ở **Quản trị, Căn nhà**, bấm vào giá của căn, gõ giá mới rồi nhấn Enter.

### Sửa nhiều căn một lúc, ví dụ đổi giá dịp lễ

1. Ở trang **Nhập từ Excel**, bấm **Tải dữ liệu hiện tại**.
2. Sửa trong Excel. Giữ nguyên cột **Mã căn**, vì web dựa vào mã để biết đang sửa căn nào.
3. Nhập lại tệp. Trang xem trước ghi rõ giá trị cũ và giá trị mới của từng căn.

Ô để trống nghĩa là giữ nguyên giá trị cũ. Muốn xóa một giá trị thì ghi `không`.

## 5. Ảnh, ảnh 360 và video

| Loại | Cách thêm | Yêu cầu |
| --- | --- | --- |
| Ảnh thường | Tải từ máy trong trang sửa căn, hoặc liên kết trong Excel | JPG, PNG, WebP hoặc AVIF, tối đa 20 MB. Nên rộng từ 1.600 điểm ảnh |
| Ảnh 360 | Như trên | Ảnh chụp toàn cảnh, rộng gấp đôi chiều cao |
| Video | Liên kết https | Tệp `.mp4` đặt trên một nơi lưu trữ công khai |

- Mỗi căn tối đa 40 ảnh và video.
- Ảnh tải lên được tự thu nhỏ và bỏ thông tin ẩn như vị trí chụp.
- Liên kết Google Drive, Google Photos, Facebook, YouTube không dùng được, vì chúng mở ra một trang xem chứ không phải tệp ảnh. Hãy tải ảnh về máy rồi tải lên web.
- Ảnh HEIC của iPhone chưa đọc được. Trên iPhone vào Cài đặt, Camera, Định dạng, chọn Tương thích nhất.
- Chỉ dùng ảnh bạn có quyền sử dụng.

## 6. Thêm một tiện ích chưa có

1. Vào **Quản trị, Tiện ích, Thêm tiện ích**. Nhập tên và nhóm. Tiện ích có ngay trong biểu mẫu căn nhà, tệp Excel và bộ lọc của khách.
2. Mở các căn có tiện ích đó và đánh dấu, hoặc sửa hàng loạt bằng Excel.
3. Muốn hệ chuyên gia ưu tiên tiện ích này thì thêm một luật ở **Quản trị, Hệ chuyên gia, Thêm luật**.

   Biểu mẫu có ba lựa chọn: khi khách như thế nào, ưu tiên căn có tiện ích gì, cộng bao nhiêu điểm. Các luật có sẵn cộng từ 10 đến 20 điểm. Câu luật hiện ngay bên dưới để bạn đọc lại trước khi lưu, ví dụ "Nếu mục đích là làm việc thì cộng 10 điểm cho căn có máy chiếu".

   Nút **Viết luật nâng cao** dành cho luật nhiều điều kiện hoặc luật bắt buộc. Phần này viết bằng JSON, danh sách các từ dùng được nằm ngay dưới ô soạn.

Luật mới có hiệu lực ngay ở lần tìm tiếp theo. Mục **Nhật ký** ghi lại ai đổi, lúc nào và đổi phần nào. Tiện ích đang có căn hoặc luật dùng tới thì không xóa được.

## 7. Kiểm tra sau khi thêm

1. Vào **Quản trị, Hệ chuyên gia**.
   - Dòng đầu vẫn báo "đang chạy ổn". Nếu có điểm cần xem lại, bấm **Sửa luật** ngay tại dòng đó.
   - Bảng **Tình huống chuẩn** vẫn đạt đủ. Cột cuối cho thấy căn nào đứng đầu trên dữ liệu thật của bạn, hãy xem kết quả có hợp lý không.
   - **Thử một nhu cầu**: nhập như một khách thật, xem luật nào được dùng và căn nào đứng đầu.
2. Vào **Quản trị, Căn nhà**, bấm **Cần xem lại**. Danh sách này gom các căn thiếu ảnh, thiếu tiện ích, tọa độ ngoài Việt Nam, hoặc số khách không khớp số phòng.
3. Mở http://localhost:3000/tim như một khách và tìm thử vài chuyến đi.

Một căn thật không được gợi ý thường do ba nguyên nhân: chưa khai đủ tiện ích, số khách tối đa nhỏ hơn số khách tìm, hoặc căn còn ở mục Chờ duyệt.

## 8. Ẩn căn mẫu

Khi đã có căn thật, vào **Quản trị, Căn nhà** và bấm **Ẩn căn mẫu**. 16 căn mẫu biến mất khỏi web nhưng không bị xóa. Bấm **Hiện lại căn mẫu** để đưa chúng trở lại, ví dụ khi cần trình bày đồ án.

## 9. Lỗi thường gặp

| Web báo | Cách sửa |
| --- | --- |
| Không thấy dòng tiêu đề | Dòng đầu của trang tính phải là tên các cột. Chép dữ liệu vào tệp mẫu |
| Còn thiếu: … | Điền các cột được nêu tên. Căn mới cần đủ mọi cột bắt buộc |
| Chưa có tài khoản chủ nhà … | Tạo tài khoản ở mục Chủ nhà trước, hoặc sửa lại email |
| Tiện ích chưa có trên web: … | Sửa theo trang tính Tiện ích, hoặc thêm tiện ích trước khi nhập |
| Vĩ độ và kinh độ đang bị đảo | Viết vĩ độ trước. Ở Việt Nam vĩ độ từ 8 đến 23, kinh độ từ 102 đến 114 |
| Đã có căn cùng tên ở … | Căn này đã nhập rồi. Muốn sửa thì điền cột Mã căn |
| Tệp .xls đời cũ chưa đọc được | Trong Excel chọn Lưu thành, chọn loại .xlsx |
| … chỉ mở ra trang xem, không phải tệp | Liên kết ảnh là của Google Drive, Facebook… Hãy tải ảnh từ máy lên |
| Dữ liệu trên web đã thay đổi từ lúc bạn xem trước | Có người vừa sửa căn. Chọn lại tệp để xem trước lần nữa |

## 10. Lỡ nhập nhầm

- Nhầm một căn: ở **Quản trị, Căn nhà**, bấm **Xóa** ở dòng của căn đó.
- Nhầm vài căn: đánh dấu các căn sai, rồi bấm **Xóa hẳn** ở thanh phía dưới. Chọn được nhiều trang cùng lúc.
- Căn từng có đơn đặt hoặc đơn quảng cáo thì không xóa được, vì sổ giao dịch vẫn cần căn đó. Web sẽ hỏi bạn có muốn **Ẩn** thay không.
- Nhầm nhiều căn: đưa dữ liệu về bản sao lưu ở bước 1.

      npm run db:backups
      npm run db:restore -- 2026-12-26_09-00-00

  Lệnh đầu liệt kê các bản đang có, lệnh sau đưa dữ liệu về bản bạn chọn. Trước khi thay, web tự sao lưu dữ liệu hiện tại thêm một lần, nên vẫn quay lại được. Sau đó tắt và chạy lại `npm run dev`. **Đơn đặt phòng và giao dịch phát sinh sau bản sao lưu cũng mất theo**, nên chỉ dùng cách này khi web chưa có khách thật.
