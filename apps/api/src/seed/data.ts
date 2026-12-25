export const amenities = [
  ['pool', 'Bể bơi', 'Ngoài trời'], ['bbq', 'Khu nướng BBQ', 'Ngoài trời'], ['garden', 'Sân vườn', 'Ngoài trời'], ['terrace', 'Sân thượng', 'Ngoài trời'],
  ['fence', 'Hàng rào, cổng riêng', 'An toàn'], ['ground_floor_room', 'Phòng ngủ tầng trệt', 'An toàn'], ['kids_area', 'Khu vui chơi trẻ em', 'An toàn'],
  ['kitchen', 'Bếp', 'Trong nhà'], ['air_conditioner', 'Điều hòa', 'Trong nhà'], ['wifi', 'Wifi', 'Trong nhà'], ['washer', 'Máy giặt', 'Trong nhà'], ['karaoke', 'Karaoke', 'Trong nhà'], ['workspace', 'Bàn làm việc', 'Trong nhà'],
  ['parking', 'Chỗ đậu xe', 'Tiện nghi khác'], ['sea_view', 'Hướng biển', 'Cảnh quan'], ['mountain_view', 'Hướng núi', 'Cảnh quan'],
].map(([code, name, group]) => ({ code: code!, name: name!, group: group! }));

export const users = [
  { email: 'admin@example.com', fullName: 'Quản trị viên', phone: null, role: 'ADMIN' as const },
  { email: 'chunha@example.com', fullName: 'Chủ nhà Minh', phone: '0900000001', role: 'HOST' as const },
  { email: 'chunha2@example.com', fullName: 'Chủ nhà Lan', phone: '0900000002', role: 'HOST' as const },
  { email: 'khach@example.com', fullName: 'Khách Hà', phone: '0900000003', role: 'GUEST' as const },
];

// Căn hư cấu, tọa độ chỉ nằm gần trung tâm từng thành phố.
// [tên, loại, thành phố, vĩ độ, kinh độ, phòng ngủ, giường, phòng tắm, khách, m2, giá, giá cuối tuần, tiện ích, mã ảnh Unsplash]
type Row = [string, 'HOMESTAY' | 'VILLA', string, number, number, number, number, number, number, number, number, number, string, string];
const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=1600&q=75&fm=jpg&fit=crop`;
const rows: Row[] = [
  ['Villa Đồi Thông Sương Sớm', 'VILLA', 'Đà Lạt', 11.932, 108.43, 5, 7, 4, 14, 320, 3200000, 3900000, 'bbq garden fence ground_floor_room kids_area kitchen wifi washer parking mountain_view', '1449158743715-0a90ebb6d2d8'],
  ['Nhà Gỗ Bên Hồ', 'HOMESTAY', 'Đà Lạt', 11.945, 108.45, 2, 2, 1, 4, 85, 950000, 1200000, 'garden kitchen wifi parking mountain_view workspace', '1470770841072-f978cf4d019e'],
  ['Homestay Vườn Hồng', 'HOMESTAY', 'Đà Lạt', 11.96, 108.44, 3, 4, 2, 8, 140, 1450000, 1750000, 'bbq garden fence kitchen wifi washer parking', '1518780664697-55e3ad937233'],
  ['Villa Nắng Cao Nguyên', 'VILLA', 'Đà Lạt', 11.91, 108.46, 7, 10, 6, 20, 450, 5200000, 6400000, 'bbq garden terrace fence karaoke kitchen wifi parking mountain_view ground_floor_room', '1600585154340-be6161a56a0c'],
  ['Gác Mái Cho Hai Người', 'HOMESTAY', 'Đà Lạt', 11.941, 108.437, 1, 1, 1, 2, 40, 620000, 780000, 'wifi workspace mountain_view kitchen', '1502672260266-1c1ef2d93688'],
  ['Villa Sóng Xanh', 'VILLA', 'Vũng Tàu', 10.345, 107.095, 5, 8, 5, 16, 300, 4500000, 6200000, 'pool bbq terrace karaoke kitchen air_conditioner wifi parking sea_view', '1613490493576-7fde63acd811'],
  ['Villa Gia Đình Bãi Sau', 'VILLA', 'Vũng Tàu', 10.338, 107.09, 4, 6, 4, 12, 260, 3600000, 4800000, 'pool bbq garden fence kids_area ground_floor_room kitchen air_conditioner wifi washer parking', '1564013799919-ab600027ffc6'],
  ['Nhà Phố Gần Biển', 'HOMESTAY', 'Vũng Tàu', 10.352, 107.08, 3, 4, 2, 8, 130, 1500000, 2100000, 'terrace kitchen air_conditioner wifi washer parking', '1512917774080-9991f1c4c750'],
  ['Villa Tiệc Hồ Bơi', 'VILLA', 'Vũng Tàu', 10.36, 107.1, 6, 10, 6, 20, 380, 5800000, 7900000, 'pool bbq garden karaoke kitchen air_conditioner wifi parking', '1571896349842-33c89424de2d'],
  ['Villa Cầu Rồng', 'VILLA', 'Đà Nẵng', 16.06, 108.235, 4, 5, 4, 10, 240, 3300000, 3900000, 'pool bbq fence kitchen air_conditioner wifi washer parking ground_floor_room', '1600596542815-ffad4c1539a9'],
  ['Homestay Biển Mỹ An', 'HOMESTAY', 'Đà Nẵng', 16.048, 108.245, 2, 3, 2, 5, 90, 980000, 1150000, 'kitchen air_conditioner wifi washer workspace sea_view', '1499793983690-e29da59ef1c2'],
  ['Nhà Vườn Sơn Trà', 'HOMESTAY', 'Đà Nẵng', 16.09, 108.25, 3, 4, 3, 8, 180, 1700000, 2000000, 'garden bbq fence kids_area kitchen air_conditioner wifi parking', '1520250497591-112f2f40a3f4'],
  ['Villa Làm Việc Từ Xa', 'VILLA', 'Đà Nẵng', 16.052, 108.22, 3, 3, 3, 6, 170, 2300000, 2500000, 'pool kitchen air_conditioner wifi washer workspace parking', '1582268611958-ebfd161ef9cf'],
  ['Nhà Sàn Bản Mây', 'HOMESTAY', 'Sa Pa', 22.33, 103.84, 3, 6, 2, 10, 150, 1350000, 1700000, 'bbq garden kitchen wifi parking mountain_view', '1587061949409-02df41d5e562'],
  ['Villa Thung Lũng', 'VILLA', 'Sa Pa', 22.34, 103.85, 4, 6, 4, 12, 280, 3900000, 4700000, 'terrace fence ground_floor_room kitchen wifi washer parking mountain_view kids_area', '1580587771525-78b9dba3b914'],
  ['Homestay Ruộng Bậc Thang', 'HOMESTAY', 'Sa Pa', 22.31, 103.88, 2, 3, 1, 5, 80, 780000, 950000, 'garden wifi mountain_view', '1542718610-a1d656d1884c'],
];

export const properties = rows.map(([title, type, city, latitude, longitude, bedrooms, beds, bathrooms, maxGuests, areaM2, basePrice, weekendPrice, codes, image]) => ({
  data: {
    title, type, city, latitude, longitude, bedrooms, beds, bathrooms, maxGuests, areaM2, basePrice, weekendPrice,
    address: `Địa chỉ mẫu, ${city}`,
    description: `${title} cho thuê nguyên căn tại ${city}, gồm ${bedrooms} phòng ngủ, ${beds} giường và ${bathrooms} phòng tắm, phù hợp tối đa ${maxGuests} khách. Đây là dữ liệu mẫu dùng để chạy thử đồ án.`,
    cleaningFee: type === 'VILLA' ? 300000 : 100000,
    depositPercent: 30,
    status: 'APPROVED' as const,
  },
  amenities: codes.split(' '),
  media: [
    { kind: 'IMAGE' as const, url: photo(image), caption: 'Ảnh minh họa, không phải căn thật' },
    { kind: 'IMAGE' as const, url: photo('1505693416388-ac5ce068fe85'), caption: 'Ảnh minh họa phòng ngủ' },
    { kind: 'VIDEO' as const, url: '/demo/tour.mp4', caption: 'Video minh họa' },
    { kind: 'PANORAMA' as const, url: '/demo/room-360.jpg', caption: 'Ảnh 360 độ minh họa phòng khách' },
  ],
}));

export const reviews: [number, number, string][] = [
  [0, 5, 'Nhà rộng, sân có hàng rào nên các bé chạy chơi thoải mái, ông bà ở phòng tầng trệt rất tiện.'],
  [1, 4, 'Yên tĩnh, nhìn ra hồ đẹp. Nước nóng hơi chậm vào buổi sáng.'],
  [5, 5, 'Hồ bơi sạch, khu nướng rộng, cả nhóm mười lăm người vẫn thoải mái.'],
  [6, 4, 'Bếp đầy đủ đồ, gần biển. Cuối tuần khu này hơi đông xe.'],
  [9, 5, 'Chủ nhà nhiệt tình, phòng sạch, đi bộ ra trung tâm được.'],
  [13, 3, 'Cảnh đẹp nhưng đường vào buổi tối hơi khó đi.'],
];
