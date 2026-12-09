// Demo content: 24 Norwegian cards sharing 3 of our own illustrations (seed/demo).
//   npm run demo:add            live site (needs `npx wrangler login` once)
//   npm run demo:remove         live site
//   npm run demo:add:local      local dev (.wrangler/state), same for demo:remove:local
// Demo cards are marked created_by = 'demo' and their images live under demo/ in R2, so removing
// them never touches cards an editor made. Categories are added only if missing and are kept on
// remove (editors may have filed their own cards in them). No editor rows are ever written.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const demo = join(root, 'seed', 'demo');
const [action, where] = process.argv.slice(2);
const local = where === '--local';
const BUCKET = 'kort-nyhet-images';
const MARK = 'demo';
const IMAGES = {
  fjord: 'Tegning av fjell og en blå fjord en solrik dag',
  nordlys: 'Tegning av grønt nordlys over mørke fjell og en liten by',
  diagram: 'Tegning av et søylediagram i rødt, blått og grønt',
};

const CATEGORIES = [
  ['innenriks', 'Innenriks', 10], ['utenriks', 'Utenriks', 20], ['sport', 'Sport', 30],
  ['okonomi', 'Økonomi', 40], ['kultur', 'Kultur', 50], ['teknologi', 'Teknologi', 60],
];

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
}

const q = (s) => (s == null ? 'NULL' : `'${String(s).replaceAll("'", "''")}'`);
const cards = JSON.parse(readFileSync(join(demo, 'cards.json'), 'utf8'));

function addSql() {
  const lines = [`DELETE FROM cards WHERE created_by = '${MARK}';`];
  for (const [slug, name, sort] of CATEGORIES) {
    lines.push(`INSERT OR IGNORE INTO categories (slug, name, sort_order) VALUES (${q(slug)}, ${q(name)}, ${sort});`);
  }
  cards.forEach((c, i) => {
    const id = `01JDEMC${String(i + 1).padStart(19, '0')}`; // 26 chars like a ULID
    const minutesAgo = 12 + i * 47; // spread over the last ~18 hours, newest first
    lines.push(`INSERT INTO cards (id, category_id, headline, summary, image_key, image_alt, source_name, source_url, teaser, status, published_at, created_by) VALUES (${q(id)}, (SELECT id FROM categories WHERE slug = ${q(c.cat)}), ${q(c.h)}, ${q(c.s)}, ${q(`demo/${c.img}.jpg`)}, ${q(IMAGES[c.img])}, 'Kort nyhet (demo)', ${q(`https://example.com/demo/${c.slug}`)}, ${q(c.t)}, 'published', strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-${minutesAgo} minutes'), '${MARK}');`);
  });
  return lines.join('\n');
}

function runSql(sql) {
  const file = join(mkdtempSync(join(tmpdir(), 'kort-demo-')), 'demo.sql');
  writeFileSync(file, sql);
  wrangler(['d1', 'execute', 'DB', ...target, ...config, `--file=${file}`, '--yes']);
}

const label = local ? 'local dev' : 'the live site';
if (action === 'add') {
  console.log(`Uploading 3 demo images to ${label}...`);
  for (const name of Object.keys(IMAGES)) {
    wrangler(['r2', 'object', 'put', `${BUCKET}/demo/${name}.jpg`, ...target, ...config,
      `--file=${join(demo, 'images', `${name}.jpg`)}`, '--content-type=image/jpeg'], true);
  }
  console.log(`Adding ${cards.length} demo cards...`);
  runSql(addSql());
  console.log(`\nDone. Open ${label === 'local dev' ? 'http://localhost:5173' : 'your reader address'}; new cards show within 30 seconds.`);
} else if (action === 'remove') {
  console.log(`Removing demo cards from ${label}...`);
  runSql(`DELETE FROM cards WHERE created_by = '${MARK}';`);
  console.log('Removing demo images...');
  for (const name of Object.keys(IMAGES)) {
    wrangler(['r2', 'object', 'delete', `${BUCKET}/demo/${name}.jpg`, ...target, ...config], true);
  }
  console.log('\nDone. Your own cards and categories were not touched.');
} else {
  console.log('Use: npm run demo:add | demo:remove | demo:add:local | demo:remove:local');
  process.exit(1);
}
