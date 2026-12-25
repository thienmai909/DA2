// Quản lý một cụm PostgreSQL riêng cho dự án trong .pgdata (cổng 5433).
// Không đụng tới dịch vụ PostgreSQL có sẵn trên máy.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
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

const uploads = process.env.UPLOAD_DIR || join(root, 'uploads');
const backups = join(root, 'backups');

/** Tham số kết nối. Mật khẩu đi qua biến môi trường để không lộ trong danh sách tiến trình. */
function target() {
  const u = new URL((process.env.DATABASE_URL ?? readEnv().DATABASE_URL).replace(/^"|"$/g, ''));
  return { args: ['-h', u.hostname, '-p', u.port || '5432', '-U', decodeURIComponent(u.username), '-d', u.pathname.slice(1)], env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password), PGCLIENTENCODING: 'UTF8' } };
}

/** Chép toàn bộ dữ liệu và ảnh đã tải lên vào backups/<ngày giờ>. Trả về tên thư mục. */
export function backup(bin, note = '') {
  const { args, env } = target();
  const name = new Date().toLocaleString('sv-SE').replace(' ', '_').replaceAll(':', '-') + note;
  const dir = join(backups, name);
  mkdirSync(dir, { recursive: true });
  const r = run(bin, 'pg_dump', [...args, '--no-owner', '--no-privileges', '-f', join(dir, 'du-lieu.sql')], { env });
  if (r.status !== 0) { rmSync(dir, { recursive: true, force: true }); throw new Error(`Không sao lưu được:\n${r.stderr}`); }
  if (existsSync(uploads)) cpSync(uploads, join(dir, 'uploads'), { recursive: true });
  return name;
}

/** Đưa dữ liệu về một bản sao lưu. Chạy trong một giao dịch: lỗi giữa chừng thì dữ liệu hiện tại giữ nguyên. */
export function restore(bin, name) {
  const dir = join(backups, name);
  const sql = join(dir, 'du-lieu.sql');
  if (!/^[\w-]+$/.test(name) || !existsSync(sql)) throw new Error(`Không có bản sao lưu "${name}". Xem danh sách: npm run db:backups`);
  const before = backup(bin, '_truoc-khi-phuc-hoi');
  const { args, env } = target();
  const clear = 'DROP SCHEMA public CASCADE; CREATE SCHEMA public; ALTER SCHEMA public OWNER TO pg_database_owner; GRANT USAGE ON SCHEMA public TO PUBLIC;';
  const r = run(bin, 'psql', [...args, '-X', '-q', '-1', '-v', 'ON_ERROR_STOP=1', '-c', clear, '-f', sql], { env });
  if (r.status !== 0) throw new Error(`Không phục hồi được, dữ liệu hiện tại vẫn giữ nguyên:\n${r.stderr.split('\n').filter((l) => /ERROR|FATAL|error:/.test(l)).join('\n') || r.stderr}`);
  if (existsSync(join(dir, 'uploads'))) cpSync(join(dir, 'uploads'), uploads, { recursive: true });
  return before;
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
  try {
    if (command === 'backup') console.log(`Đã sao lưu vào backups/${backup(bin)}`);
    if (command === 'backups') console.log(existsSync(backups) ? readdirSync(backups).filter((d) => existsSync(join(backups, d, 'du-lieu.sql'))).map((d) => `${d}  ${Math.ceil(statSync(join(backups, d, 'du-lieu.sql')).size / 1024)} KB`).join('\n') || 'Chưa có bản sao lưu nào' : 'Chưa có bản sao lưu nào');
    if (command === 'restore') {
      const name = process.argv[3];
      if (!name) throw new Error('Thiếu tên bản sao lưu. Ví dụ: npm run db:restore -- 2026-12-26_09-00-00');
      const before = restore(bin, name);
      console.log(`Đã đưa dữ liệu về bản ${name}. Dữ liệu ngay trước đó nằm ở backups/${before}. Hãy tắt rồi chạy lại npm run dev.`);
    }
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  if (['start', 'stop', 'status'].includes(command)) console.log(isRunning(bin) ? 'PostgreSQL của dự án: đang chạy' : 'PostgreSQL của dự án: đã dừng');
}
