import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: '../../.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Đọc trực tiếp process.env để "prisma generate" chạy được cả khi chưa có .env.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
