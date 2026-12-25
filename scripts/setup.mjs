// Chạy một lần sau khi npm install: tạo .env, dựng CSDL, chạy migration và nạp dữ liệu mẫu.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { findBin, init, readEnv, root, start } from './db.mjs';

const envFile = join(root, '.env');
if (!existsSync(envFile)) {
  const db = randomBytes(18).toString('hex');
  writeFileSync(envFile, readFileSync(join(root, '.env.example'), 'utf8')
    .replaceAll('doi-mat-khau-nay', db)
    .replace('thay-bang-chuoi-ngau-nhien-it-nhat-32-ky-tu', randomBytes(32).toString('hex'))
    .replace('mat-khau-cho-tai-khoan-mau', `demo-${randomBytes(4).toString('hex')}`));
  console.log('Đã tạo .env');
}

const bin = findBin();
if (bin) { init(bin); start(bin); }
else console.log('Không thấy PostgreSQL cài sẵn, giả định CSDL chạy bằng Docker (docker compose up -d).');

const env = readEnv();
const pg = createRequire(join(root, 'apps/api/package.json'))('pg');
const url = new URL(env.DATABASE_URL);
url.pathname = '/postgres';
const client = new pg.Client({ connectionString: url.href });
await client.connect();
for (const name of ['homestay', 'homestay_test']) {
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (!rowCount) await client.query(`CREATE DATABASE ${name}`);
}
await client.end();

for (const script of ['generate', 'db:migrate', 'db:seed']) {
  const r = spawnSync(`npm run ${script} -w api`, { cwd: root, stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
console.log('\nXong. Chạy "npm run dev" rồi mở http://localhost:3000');
console.log('Mật khẩu các tài khoản mẫu nằm ở biến SEED_PASSWORD trong file .env');
