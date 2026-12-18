// Demo content: 24 Norwegian cards sharing 3 of our own illustrations (seed/demo).
//   npm run demo:add            live site (needs `npx wrangler login` once)
//   npm run demo:remove         live site
//   npm run demo:add:local      local dev (.wrangler/state), same for demo:remove:local
// Demo cards are marked created_by = 'demo' and their images live under demo/ in R2, so removing
// them never touches cards an editor made. Categories are added only if missing and are kept on
// remove (editors may have filed their own cards in them). No editor rows are ever written.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, q, makeWrangler } from './wrangler.mjs';

const demo = join(root, 'seed', 'demo');
const [action, where] = process.argv.slice(2);
const local = where === '--local';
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

const w = makeWrangler(local);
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

const label = w.label;
if (action === 'add') {
  console.log(`Uploading 3 demo images to ${label}...`);
  for (const name of Object.keys(IMAGES)) {
    w.putImage(`demo/${name}.jpg`, join(demo, 'images', `${name}.jpg`));
  }
  console.log(`Adding ${cards.length} demo cards...`);
  w.runSql(addSql());
  console.log(`\nDone. Open ${label === 'local dev' ? 'http://localhost:5173' : 'your reader address'}; new cards show within 30 seconds.`);
} else if (action === 'remove') {
  console.log(`Removing demo cards from ${label}...`);
  w.runSql(`DELETE FROM cards WHERE created_by = '${MARK}';`);
  console.log('Removing demo images...');
  for (const name of Object.keys(IMAGES)) {
    w.deleteImage(`demo/${name}.jpg`);
  }
  console.log('\nDone. Your own cards and categories were not touched.');
} else {
  console.log('Use: npm run demo:add | demo:remove | demo:add:local | demo:remove:local');
  process.exit(1);
}
