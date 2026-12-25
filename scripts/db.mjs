// Quản lý một cụm PostgreSQL riêng cho dự án trong .pgdata (cổng 5433).
// Không đụng tới dịch vụ PostgreSQL có sẵn trên máy.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = join(root, '.pgdata');
const exe = process.platform === 'win32' ? '.exe' : '';

export function readEnv() {
  const file = join(root, '.env');
  if (!existsSync(file)) throw new Error('Chưa có file .env. Hãy chạy: npm run setup');
  return Object.fromEntries(
    readFileSync(file, 'utf8').split(/\r?\n/)
      .filter((l) => /^[A-Z_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

export function findBin() {
  const dirs = [];
  if (process.env.PG_BIN) dirs.push(process.env.PG_BIN);
  for (const base of ['C:/Program Files/PostgreSQL', '/usr/lib/postgresql', '/opt/homebrew/opt']) {
    if (!existsSync(base)) continue;
    const versions = readdirSync(base).sort((a, b) => (parseInt(b.replace(/\D/g, '')) || 0) - (parseInt(a.replace(/\D/g, '')) || 0));
    for (const v of versions) dirs.push(join(base, v, 'bin'));
  }
  return dirs.find((d) => existsSync(join(d, `initdb${exe}`)) && existsSync(join(d, `pg_ctl${exe}`)));
}

function run(bin, name, args, opts = {}) {
  return spawnSync(join(bin, name + exe), args, { encoding: 'utf8', windowsHide: true, ...opts });
}

export function isRunning(bin) {
  return existsSync(data) && run(bin, 'pg_ctl', ['status', '-D', data]).status === 0;
}

export function init(bin) {
  if (existsSync(join(data, 'PG_VERSION'))) return;
  const { DB_PASSWORD } = readEnv();
  const pw = join(root, '.pgpass.tmp');
  writeFileSync(pw, DB_PASSWORD, { mode: 0o600 });
  try {
    const r = run(bin, 'initdb', ['-D', data, '-U', 'homestay', '-E', 'UTF8', '--no-locale', '-A', 'scram-sha-256', `--pwfile=${pw}`]);
    if (r.status !== 0) throw new Error(`initdb lỗi:\n${r.stderr}`);
  } finally {
    rmSync(pw, { force: true });
  }
}

export function start(bin) {
  if (isRunning(bin)) return;
  const { DB_PORT } = readEnv();
  // stdio 'ignore' để tiến trình postgres không giữ terminal.
  const r = run(bin, 'pg_ctl', ['start', '-w', '-D', data, '-l', join(data, 'server.log'), '-o', `-p ${Number(DB_PORT)} -c listen_addresses=localhost`], { stdio: 'ignore' });
  if (r.status !== 0) throw new Error(`Không khởi động được PostgreSQL. Xem ${join(data, 'server.log')}`);
}

export function stop(bin) {
  if (isRunning(bin)) run(bin, 'pg_ctl', ['stop', '-w', '-m', 'fast', '-D', data], { stdio: 'ignore' });
}

const command = process.argv[1] === fileURLToPath(import.meta.url) ? process.argv[2] : undefined;
if (command) {
  const bin = findBin();
  if (!bin) {
    console.error('Không tìm thấy PostgreSQL. Đặt biến PG_BIN hoặc dùng: docker compose up -d');
    process.exit(1);
  }
  if (command === 'start') { init(bin); start(bin); }
  if (command === 'stop') stop(bin);
  console.log(isRunning(bin) ? 'PostgreSQL của dự án: đang chạy' : 'PostgreSQL của dự án: đã dừng');
}
