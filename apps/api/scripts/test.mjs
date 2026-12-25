// Chạy kiểm thử trên CSDL riêng (TEST_DATABASE_URL), không đụng dữ liệu đang dùng.
import { config } from 'dotenv';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

config({ path: '../../.env', quiet: true });
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) throw new Error('TEST_DATABASE_URL phải trỏ tới CSDL có tên kết thúc bằng _test');
const env = { ...process.env, UPLOAD_DIR: join(tmpdir(), 'homestay-test-uploads'), DATABASE_URL: url, NODE_ENV: 'test', PAYMENT_PROVIDER: 'mock' };
const unitOnly = process.argv[2] === 'unit';

const run = (cmd) => { const r = spawnSync(cmd, { env, stdio: 'inherit', shell: true }); if (r.status !== 0) process.exit(r.status ?? 1); };
if (!unitOnly) run('npx prisma migrate deploy');
const files = readdirSync('src/test').filter((f) => f.endsWith('.test.ts') && (!unitOnly || !f.startsWith('e2e'))).map((f) => `dist/test/${f.replace('.ts', '.js')}`);
run(`node --test ${files.join(' ')}`);
