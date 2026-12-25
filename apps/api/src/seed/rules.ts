import type { Rule } from '../knowledge/types.js';

/** Bộ luật khởi tạo. Sau khi nạp, admin sửa trực tiếp trong CSDL qua trang quản trị. */
export const seedRules: Rule[] = [
  // Tầng 1: từ thông tin khách nhập suy ra đặc điểm của nhóm
  { code: 'R01', name: 'Có trẻ em', kind: 'INFER', salience: 100, conditions: { all: [{ fact: 'children', op: 'gte', value: 1 }] }, actions: [{ type: 'assert', fact: 'hasChildren', value: true }] },
  { code: 'R02', name: 'Có người lớn tuổi', kind: 'INFER', salience: 100, conditions: { all: [{ fact: 'elderly', op: 'gte', value: 1 }] }, actions: [{ type: 'assert', fact: 'hasElderly', value: true }] },
  { code: 'R03', name: 'Nhóm đông', kind: 'INFER', salience: 100, conditions: { all: [{ fact: 'guests', op: 'gte', value: 8 }] }, actions: [{ type: 'assert', fact: 'largeGroup', value: true }] },
  { code: 'R04', name: 'Lưu trú dài ngày', kind: 'INFER', salience: 100, conditions: { all: [{ fact: 'nights', op: 'gte', value: 4 }] }, actions: [{ type: 'assert', fact: 'longStay', value: true }] },
  { code: 'R05', name: 'Mùa nóng', kind: 'INFER', salience: 100, conditions: { all: [{ fact: 'month', op: 'gte', value: 4 }, { fact: 'month', op: 'lte', value: 8 }] }, actions: [{ type: 'assert', fact: 'season', value: 'hot' }] },
  { code: 'R06', name: 'Nhiều thế hệ', kind: 'INFER', salience: 90, conditions: { all: [{ fact: 'hasChildren', op: 'eq', value: true }, { fact: 'hasElderly', op: 'eq', value: true }] }, actions: [{ type: 'assert', fact: 'multiGeneration', value: true }] },

  // Tầng 2: từ đặc điểm suy ra nhu cầu
  { code: 'R10', name: 'Gia đình cần yên tĩnh và an toàn', kind: 'INFER', salience: 80, conditions: { any: [{ fact: 'groupType', op: 'eq', value: 'family' }, { fact: 'hasChildren', op: 'eq', value: true }, { fact: 'multiGeneration', op: 'eq', value: true }] }, actions: [{ type: 'assert', fact: 'needSafety', value: true }] },
  { code: 'R11', name: 'Tiệc tùng cần không gian chung', kind: 'INFER', salience: 80, conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'party' }] }, actions: [{ type: 'assert', fact: 'needSharedSpace', value: true }] },
  { code: 'R12', name: 'Nhóm bạn đông cần không gian chung', kind: 'INFER', salience: 75, conditions: { all: [{ fact: 'groupType', op: 'eq', value: 'friends' }, { fact: 'largeGroup', op: 'eq', value: true }] }, actions: [{ type: 'assert', fact: 'needSharedSpace', value: true }] },
  { code: 'R13', name: 'Cần tự nấu ăn', kind: 'INFER', salience: 75, conditions: { any: [{ fact: 'longStay', op: 'eq', value: true }, { fact: 'multiGeneration', op: 'eq', value: true }] }, actions: [{ type: 'assert', fact: 'needKitchen', value: true }] },
  { code: 'R14', name: 'Cặp đôi ngủ chung một phòng', kind: 'INFER', salience: 75, conditions: { all: [{ fact: 'groupType', op: 'eq', value: 'couple' }] }, actions: [{ type: 'assert', fact: 'idealBedrooms', value: 1 }] },
  { code: 'R15', name: 'Hai người mỗi phòng ngủ', kind: 'INFER', salience: 60, conditions: { all: [{ fact: 'guests', op: 'exists' }] }, actions: [{ type: 'assert', fact: 'idealBedrooms', value: { fact: 'guests', divide: 2, round: 'ceil' } }] },

  // Tầng 3a: luật cứng, loại căn không đáp ứng
  { code: 'R20', name: 'Đủ chỗ ở', kind: 'HARD', salience: 50, conditions: { all: [{ fact: 'guests', op: 'exists' }] }, actions: [{ type: 'require', field: 'maxGuests', op: 'gte', value: { fact: 'guests' }, because: 'Đủ chỗ cho cả nhóm' }] },
  { code: 'R21', name: 'Tối đa bốn người mỗi phòng ngủ', kind: 'HARD', salience: 50, conditions: { all: [{ fact: 'guests', op: 'gte', value: 5 }] }, actions: [{ type: 'require', field: 'bedrooms', op: 'gte', value: { fact: 'guests', divide: 4, round: 'ceil' }, because: 'Không quá bốn người mỗi phòng ngủ' }] },
  { code: 'R22', name: 'Đi làm việc phải có wifi', kind: 'HARD', salience: 50, conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'work' }] }, actions: [{ type: 'require', field: 'amenities', op: 'includes', value: 'wifi', because: 'Có wifi để làm việc' }] },

  // Tầng 3b: luật mềm, cộng điểm xếp hạng
  { code: 'R30', name: 'Số phòng ngủ lý tưởng', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'idealBedrooms', op: 'exists' }] }, actions: [{ type: 'prefer', field: 'bedrooms', op: 'gte', value: { fact: 'idealBedrooms' }, weight: 20, tolerance: 3, because: 'Số phòng ngủ thoải mái cho nhóm' }] },
  { code: 'R31', name: 'An toàn cho trẻ', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'needSafety', op: 'eq', value: true }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'fence', weight: 15, because: 'Có hàng rào, cổng riêng an toàn cho gia đình' }] },
  { code: 'R32', name: 'Khu vui chơi trẻ em', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'hasChildren', op: 'eq', value: true }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'kids_area', weight: 15, because: 'Có khu vui chơi cho trẻ em' }] },
  { code: 'R33', name: 'Người lớn tuổi cần phòng tầng trệt', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'hasElderly', op: 'eq', value: true }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'ground_floor_room', weight: 20, because: 'Có phòng ngủ tầng trệt cho người lớn tuổi' }] },
  { code: 'R34', name: 'Tiệc ngoài trời', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'needSharedSpace', op: 'eq', value: true }] }, actions: [
    { type: 'prefer', field: 'amenities', op: 'includes', value: 'bbq', weight: 20, because: 'Có khu nướng BBQ cho cả nhóm' },
    { type: 'prefer', field: 'amenities', op: 'includesAny', value: ['garden', 'terrace'], weight: 10, because: 'Có sân vườn hoặc sân thượng để tụ họp' },
  ] },
  { code: 'R35', name: 'Karaoke cho tiệc', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'party' }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'karaoke', weight: 10, because: 'Có karaoke' }] },
  { code: 'R36', name: 'Bếp cho kỳ nghỉ dài', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'needKitchen', op: 'eq', value: true }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'kitchen', weight: 20, because: 'Có bếp để tự nấu ăn' }] },
  { code: 'R37', name: 'Giặt đồ khi ở dài ngày', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'longStay', op: 'eq', value: true }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'washer', weight: 10, because: 'Có máy giặt cho kỳ nghỉ dài' }] },
  { code: 'R38', name: 'Mùa nóng nên có bể bơi', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'season', op: 'eq', value: 'hot' }] }, actions: [
    { type: 'prefer', field: 'amenities', op: 'includes', value: 'pool', weight: 12, because: 'Có bể bơi, hợp mùa nóng' },
    { type: 'prefer', field: 'amenities', op: 'includes', value: 'air_conditioner', weight: 12, because: 'Có điều hòa, hợp mùa nóng' },
  ] },
  { code: 'R39', name: 'Nghỉ dưỡng', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'relax' }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includesAny', value: ['pool', 'garden', 'sea_view', 'mountain_view'], weight: 15, because: 'Có không gian thư giãn' }] },
  { code: 'R40', name: 'Góc làm việc', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'work' }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'workspace', weight: 20, because: 'Có bàn làm việc riêng' }] },
  { code: 'R41', name: 'Nhóm đông cần chỗ đậu xe', kind: 'SOFT', salience: 40, conditions: { all: [{ fact: 'largeGroup', op: 'eq', value: true }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'parking', weight: 10, because: 'Có chỗ đậu xe cho nhóm đông' }] },
  { code: 'R42', name: 'Ưu tiên giá mềm trong ngân sách', kind: 'SOFT', salience: 30, conditions: { all: [{ fact: 'maxPrice', op: 'exists' }] }, actions: [{ type: 'prefer', field: 'nightlyPrice', op: 'lte', value: { fact: 'maxPrice', multiply: 0.8 }, weight: 10, because: 'Giá thấp hơn ngân sách ít nhất 20%' }] },
  { code: 'R43', name: 'Ưu tiên gần điểm đến', kind: 'SOFT', salience: 30, conditions: { all: [{ fact: 'radiusKm', op: 'exists' }] }, actions: [{ type: 'prefer', field: 'distanceKm', op: 'lte', value: 3, weight: 15, tolerance: 10, because: 'Gần điểm bạn chọn' }] },
  { code: 'R44', name: 'Được khách đánh giá cao', kind: 'SOFT', salience: 20, conditions: { all: [{ fact: 'guests', op: 'exists' }] }, actions: [{ type: 'prefer', field: 'ratingAvg', op: 'gte', value: 4.5, weight: 10, tolerance: 1.5, because: 'Khách đã ở đánh giá tốt' }] },
];
