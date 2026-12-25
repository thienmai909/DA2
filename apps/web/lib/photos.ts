// Ảnh minh họa từ Unsplash cho các mẫu giao diện. Không phải ảnh thật của căn nào.
const url = (id: string) => `https://images.unsplash.com/photo-${id}?w=2000&q=75&fm=jpg&fit=crop`;

const BY_TITLE: Record<string, string> = {
  'Villa Đồi Thông Sương Sớm': '1449158743715-0a90ebb6d2d8', 'Nhà Gỗ Bên Hồ': '1470770841072-f978cf4d019e', 'Homestay Vườn Hồng': '1518780664697-55e3ad937233', 'Villa Nắng Cao Nguyên': '1600585154340-be6161a56a0c',
  'Gác Mái Cho Hai Người': '1502672260266-1c1ef2d93688', 'Villa Sóng Xanh': '1613490493576-7fde63acd811', 'Villa Gia Đình Bãi Sau': '1564013799919-ab600027ffc6', 'Nhà Phố Gần Biển': '1512917774080-9991f1c4c750',
  'Villa Tiệc Hồ Bơi': '1571896349842-33c89424de2d', 'Villa Cầu Rồng': '1600596542815-ffad4c1539a9', 'Homestay Biển Mỹ An': '1499793983690-e29da59ef1c2', 'Nhà Vườn Sơn Trà': '1520250497591-112f2f40a3f4',
  'Villa Làm Việc Từ Xa': '1582268611958-ebfd161ef9cf', 'Nhà Sàn Bản Mây': '1587061949409-02df41d5e562', 'Villa Thung Lũng': '1580587771525-78b9dba3b914', 'Homestay Ruộng Bậc Thang': '1542718610-a1d656d1884c',
};
export const photoOf = (p: { title: string }) => url(BY_TITLE[p.title] ?? '1505693416388-ac5ce068fe85');
export const PHOTO = { forest: url('1441974231531-c6227db76b6e'), beach: url('1507525428034-b723cf961d3e'), lake: url('1501785888041-af3ef285b470'), deck: url('1566073771259-6a8506099945') };
