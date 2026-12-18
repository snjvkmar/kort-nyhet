// Test content from free RSS feeds (scripts/rss-feeds.json): real headlines for trying the UI.
//   npm run rss:add:local     fetch feeds now, replace the RSS cards in local dev
//   npm run rss:remove:local  delete them again
//   npm run rss:add / rss:remove   the same on the live site (needs `npx wrangler login` once)
//   npm run rss:check         only fetch and print, writes nothing
// FOR TESTING ONLY: NRK text belongs to NRK. Feed pictures are never used; cards get our own
// demo illustrations (stored under rss/ in R2). Cards are marked created_by = 'rss'.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root, q, makeWrangler } from './wrangler.mjs';
import { parseFeed, toCard, cardId } from './rss-parse.mjs';

const [action, where] = process.argv.slice(2);
const local = where === '--local';
const MARK = 'rss';
const PER_FEED = 8;
// RSS_FEEDS=path.json swaps the feed list (used to test with a local feed).
const feeds = JSON.parse(readFileSync(process.env.RSS_FEEDS ?? join(root, 'scripts', 'rss-feeds.json'), 'utf8'));
const IMAGES = {
  fjord: 'Tegning av fjell og en blå fjord en solrik dag',
  nordlys: 'Tegning av grønt nordlys over mørke fjell og en liten by',
  diagram: 'Tegning av et søylediagram i rødt, blått og grønt',
};
const CATEGORIES = [
  ['innenriks', 'Innenriks', 10], ['utenriks', 'Utenriks', 20], ['sport', 'Sport', 30],
  ['okonomi', 'Økonomi', 40], ['kultur', 'Kultur', 50], ['teknologi', 'Teknologi', 60],
];
const IMAGE_FOR = { innenriks: 'fjord', utenriks: 'fjord', sport: 'nordlys', kultur: 'nordlys',
  okonomi: 'diagram', teknologi: 'diagram' };

async function fetchCards() {
  const seen = new Set();
  const out = [];
  for (const f of feeds) {
    let xml;
    try {
      const res = await fetch(f.url, { headers: { 'user-agent': 'kort-nyhet-test/0.1' }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      xml = await res.text();
    } catch (e) {
      console.warn(`  skipped ${f.url} (${e.message})`);
      continue;
    }
    const cards = parseFeed(xml).map((i) => toCard(i)).filter((c) => c && !seen.has(c.link));
    for (const c of cards.slice(0, PER_FEED)) {
      seen.add(c.link);
      out.push({ ...c, cat: f.cat, source: f.source, id: await cardId(c.link) });
    }
    console.log(`  ${f.source} ${f.cat}: ${Math.min(cards.length, PER_FEED)} cards`);
  }
  return out;
}

function addSql(cards) {
  const lines = [`DELETE FROM cards WHERE created_by = '${MARK}';`];
  for (const [slug, name, sort] of CATEGORIES) {
    lines.push(`INSERT OR IGNORE INTO categories (slug, name, sort_order) VALUES (${q(slug)}, ${q(name)}, ${sort});`);
  }
  for (const c of cards) {
    const img = IMAGE_FOR[c.cat] ?? 'fjord';
    lines.push(`INSERT OR REPLACE INTO cards (id, category_id, headline, summary, image_key, image_alt, source_name, source_url, status, published_at, created_by) SELECT ${q(c.id)}, id, ${q(c.headline)}, ${q(c.summary)}, ${q(`rss/${img}.jpg`)}, ${q(IMAGES[img])}, ${q(c.source)}, ${q(c.link)}, 'published', ${q(c.date)}, '${MARK}' FROM categories WHERE slug = ${q(c.cat)};`);
  }
  return lines.join('\n');
}

if (action === 'check') {
  console.log('Fetching feeds (nothing is written)...');
  for (const c of await fetchCards()) console.log(`\n[${c.cat}] ${c.headline}\n  ${c.summary}\n  ${c.link}  ${c.date}`);
} else if (action === 'add') {
  const w = makeWrangler(local);
  console.log('Fetching feeds...');
  const cards = await fetchCards();
  if (!cards.length) {
    console.error('\nNo cards: no feed could be read. Check your internet connection and scripts/rss-feeds.json.');
    process.exit(1);
  }
  console.log(`Uploading 3 pictures to ${w.label}...`);
  for (const name of Object.keys(IMAGES)) w.putImage(`rss/${name}.jpg`, join(root, 'seed', 'demo', 'images', `${name}.jpg`));
  console.log(`Replacing RSS cards with ${cards.length} new ones...`);
  w.runSql(addSql(cards));
  console.log(`\nDone. Open ${local ? 'http://localhost:5173' : 'your reader address'}; new cards show within 30 seconds.`);
} else if (action === 'remove') {
  const w = makeWrangler(local);
  console.log(`Removing RSS cards from ${w.label}...`);
  w.runSql(`DELETE FROM cards WHERE created_by = '${MARK}';`);
  for (const name of Object.keys(IMAGES)) w.deleteImage(`rss/${name}.jpg`);
  console.log('\nDone. Your own cards, demo cards and categories were not touched.');
} else {
  console.log('Use: npm run rss:check | rss:add:local | rss:remove:local | rss:add | rss:remove');
  process.exit(1);
}
