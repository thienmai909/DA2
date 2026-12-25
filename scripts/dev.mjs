// Khởi động CSDL, API (4000) và web (3000) cùng lúc.
import { spawn } from 'node:child_process';
import { findBin, init, root, start } from './db.mjs';

const bin = findBin();
if (bin) { init(bin); start(bin); }
const children = ['api', 'web'].map((w) => spawn(`npm run dev -w ${w}`, { cwd: root, stdio: 'inherit', shell: true }));
for (const c of children) c.on('exit', (code) => { if (code) console.error('Một tiến trình đã dừng với mã', code); });
