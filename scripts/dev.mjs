// npm run dev: both Workers at once, reader on :5173 and admin on :5174.
// They share one local D1/R2 state in .wrangler/state. Two runtimes opening that state at the
// same moment can hit "database is locked", so the admin starts once the reader answers.
// No extra dependency.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const win = process.platform === 'win32';
const kids = [];
const start = (ws) => {
  const k = spawn(win ? 'npm.cmd' : 'npm', ['run', 'dev', '-w', ws], { stdio: 'inherit', shell: win });
  k.on('exit', (code) => {
    if (code) {
      stop();
      process.exitCode = code;
    }
  });
  kids.push(k);
};
const stop = () => kids.forEach((k) => k.kill('SIGTERM'));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

start('apps/reader');
for (let i = 0; i < 120; i++) {
  const ok = await fetch('http://localhost:5173/api/health').then((r) => r.ok, () => false);
  if (ok) break;
  await sleep(500);
}
start('apps/admin');
