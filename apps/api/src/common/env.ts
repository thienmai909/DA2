import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';

config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)), quiet: true });

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu biến môi trường ${name}. Hãy chạy "npm run setup" ở thư mục gốc.`);
  return value;
}

function positiveInt(name: string, fallback: number) {
  const n = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} phải là số nguyên dương`);
  return n;
}

const production = process.env.NODE_ENV === 'production';
export const env = {
  production,
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  port: positiveInt('API_PORT', 4000),
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
  paymentProvider: process.env.PAYMENT_PROVIDER ?? 'mock',
  holdMinutes: positiveInt('DEPOSIT_HOLD_MINUTES', 15),
};

if (env.jwtSecret.length < 32) throw new Error('JWT_SECRET phải dài ít nhất 32 ký tự');
if (production && env.paymentProvider === 'mock') throw new Error('Không được dùng cổng thanh toán giả lập khi NODE_ENV=production');
