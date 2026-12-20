// Shared helpers for scripts that write to D1/R2 through wrangler (demo.mjs, rss.mjs).
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BUCKET = 'kort-nyhet-images';

/** SQL string literal (or NULL). */
export const q = (s) => (s == null ? 'NULL' : `'${String(s).replaceAll("'", "''")}'`);

export function makeWrangler(local) {
  const target = local
    ? ['--local', '--persist-to', join(root, '.wrangler', 'state')]
    : ['--remote', '--env', 'production'];
  const config = ['-c', join(root, 'apps', 'reader', 'wrangler.jsonc')];

  function wrangler(args, quiet = false) {
    const win = process.platform === 'win32';
    const r = spawnSync(win ? 'npx.cmd' : 'npx', ['wrangler', ...args], {
      cwd: root, stdio: quiet ? 'pipe' : 'inherit', shell: win, encoding: 'utf8',
    });
    if (r.status !== 0) {
      if (quiet) process.stderr.write((r.stdout ?? '') + (r.stderr ?? ''));
      console.error(`\nStopped: wrangler ${args.slice(0, 3).join(' ')} failed (see above).`);
      if (!local) console.error('Live site: check that `npx wrangler whoami` shows your account.');
      process.exit(1);
    }
    return r;
  }

  return {
    label: local ? 'local dev' : 'the live site',
    runSql(sql) {
      const file = join(mkdtempSync(join(tmpdir(), 'kort-sql-')), 'cards.sql');
      writeFileSync(file, sql);
      wrangler(['d1', 'execute', 'DB', ...target, ...config, `--file=${file}`, '--yes']);
    },
    /** Rows of a SELECT. */
    query(sql) {
      const out = wrangler(['d1', 'execute', 'DB', ...target, ...config, `--command=${sql}`, '--json'], true).stdout;
      const json = JSON.parse(out.slice(out.indexOf('[')));
      return json.flatMap((r) => r.results ?? []);
    },
    putImage(key, file) {
      wrangler(['r2', 'object', 'put', `${BUCKET}/${key}`, ...target, ...config,
        `--file=${file}`, '--content-type=image/jpeg'], true);
    },
    deleteImage(key) {
      wrangler(['r2', 'object', 'delete', `${BUCKET}/${key}`, ...target, ...config], true);
    },
  };
}
