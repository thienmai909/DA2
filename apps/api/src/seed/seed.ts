// Nạp dữ liệu mẫu. Chạy lại nhiều lần không ghi đè dữ liệu đã có.
import { commissionOf, DEFAULT_BPS } from '../common/commission.js';
import { env } from '../common/env.js';
import { addDays, today } from '../common/dates.js';
import { PrismaService } from '../common/prisma.service.js';
import { quote } from '../common/pricing.js';
import { hashPassword } from '../auth/password.js';
import { amenities, properties, reviews, users } from './data.js';
import { seedRules } from './rules.js';

const password = process.env.SEED_PASSWORD;
if (!password) throw new Error('Thiếu SEED_PASSWORD trong .env');
if (env.production) throw new Error('Không nạp dữ liệu mẫu vào môi trường production');

const db = new PrismaService();
try {
  await db.amenity.createMany({ data: amenities, skipDuplicates: true });
  // Chỉ nạp luật khi bảng trống, để không khôi phục luật mà admin đã xóa hay sửa
  if ((await db.rule.count()) === 0) await db.rule.createMany({ data: seedRules.map((r) => ({ ...r, conditions: r.conditions as object, actions: r.actions as object[] })) });

  if ((await db.user.count()) === 0) {
    const passwordHash = await hashPassword(password);
    await db.user.createMany({ data: users.map((u) => ({ ...u, passwordHash })) });
    const id = async (email: string) => (await db.user.findUniqueOrThrow({ where: { email } })).id;
    const hosts = [await id('chunha@example.com'), await id('chunha2@example.com')];
    const guestId = await id('khach@example.com');

    const created = [];
    for (const [i, p] of properties.entries()) {
      created.push(await db.property.create({
        data: { ...p.data, isSample: true, hostId: hosts[i % 2]!, amenities: { create: p.amenities.map((amenityCode) => ({ amenityCode })) }, media: { create: p.media.map((m, sort) => ({ ...m, sort })) } },
      }));
    }
    for (const [n, [index, rating, comment]] of reviews.entries()) {
      const p = created[index]!;
      const checkIn = addDays(today(), -30 - n * 3);
      const { nightlyPrice: _, ...price } = quote(p, checkIn, 2);
      await db.booking.create({
        data: {
          code: `HSDEMO${n + 1}`, propertyId: p.id, guestId, checkIn, checkOut: addDays(checkIn, 2), guests: 2, ...price, status: 'COMPLETED', holdExpiresAt: checkIn,
          events: { create: { to: 'COMPLETED', reason: 'Dữ liệu mẫu' } },
          review: { create: { propertyId: p.id, guestId, rating, comment } },
        },
      });
      await db.property.update({ where: { id: p.id }, data: { ratingAvg: rating, ratingCount: 1 } });
    }
  }
  // Giá mẫu, quản trị viên sửa được
  if ((await db.adPackage.count()) === 0) await db.adPackage.createMany({ data: [{ name: 'Nổi bật 7 ngày', days: 7, price: 199_000 }, { name: 'Nổi bật 14 ngày', days: 14, price: 349_000 }, { name: 'Nổi bật 30 ngày', days: 30, price: 599_000 }] });
  // Đơn mẫu có hoa hồng để trang quản trị có số liệu xem thử
  for (const b of await db.booking.findMany({ where: { code: { startsWith: 'HSDEMO' }, status: 'COMPLETED', earnedAt: null } })) {
    await db.booking.update({ where: { id: b.id }, data: { commissionBps: DEFAULT_BPS, commissionAmount: commissionOf(b.subtotal, DEFAULT_BPS), keptAmount: b.depositAmount, earnedAt: b.checkOut } });
  }
  // CSDL nạp từ trước còn dùng hình vẽ cũ thì đổi sang ảnh minh họa mới
  for (const { data, media } of properties) {
    for (const [sort, { url, caption }] of media.entries()) await db.media.updateMany({ where: { sort, url: { startsWith: '/demo/house-' }, property: { title: data.title } }, data: { url, caption } });
  }
  console.log(`CSDL có ${await db.property.count()} căn, ${await db.rule.count()} luật, ${await db.user.count()} tài khoản.`);
} finally {
  await db.$disconnect();
}
