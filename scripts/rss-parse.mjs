// Pure RSS 2.0 / Atom parsing and card shaping for rss.mjs. No Node imports, so the reader
// test suite can import it too. Not a full XML parser: enough for news feeds (NRK, regjeringen).

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Text of the first <tag> in xml, CDATA unwrapped, entities decoded, HTML stripped. */
function text(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!m) return '';
  let s = m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = decode(s); // HTML inside descriptions is often escaped once
  return decode(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function atomLink(xml) {
  const links = [...xml.matchAll(/<link\b([^>]*)\/?>/gi)].map((m) => m[1]);
  const pick = links.find((a) => !/rel=/.test(a) || /rel=["']alternate["']/.test(a)) ?? links[0];
  return pick?.match(/href=["']([^"']+)["']/)?.[1] ?? '';
}

/** Items of an RSS or Atom feed: { title, link, summary, date }. */
export function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return blocks.map((b) => ({
    title: text(b, 'title'),
    link: decode(text(b, 'link') || atomLink(b)),
    summary: text(b, 'description') || text(b, 'summary') || text(b, 'content'),
    date: text(b, 'pubDate') || text(b, 'dc:date') || text(b, 'published') || text(b, 'updated'),
  }));
}

/** Cut s to at most max chars at a word boundary, adding an ellipsis when cut. */
export function clip(s, max) {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
}

/** Keep at most maxWords words and 400 chars; prefer ending on a whole sentence. */
export function shortSummary(s, maxWords = 50) {
  const words = s.split(/\s+/).filter(Boolean);
  let out = words.slice(0, maxWords).join(' ');
  if (words.length > maxWords) {
    const end = Math.max(out.lastIndexOf('. '), out.lastIndexOf('! '), out.lastIndexOf('? '));
    out = end > out.length * 0.5 ? out.slice(0, end + 1) : `${out.replace(/[\s,.;:–-]+$/, '')}…`;
  }
  return clip(out, 400);
}

/** ISO UTC (second precision) from an RSS/Atom date, never in the future; null if unreadable. */
export function isoDate(s, now = Date.now()) {
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return null;
  return new Date(Math.min(t, now)).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** Stable 26-char id from the article link (Crockford-safe hex), so re-imports replace cards. */
export async function cardId(link) {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(link));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `01JRSS${hex.slice(0, 20).toUpperCase()}`;
}

/** Feed item -> card fields, or null if it can't make a valid card (summaries under minWords
 *  words, common in NRK feeds, would look empty on a card, so those items are skipped). */
export function toCard(item, headlineMax = 70, minWords = 8) {
  const date = isoDate(item.date);
  if (!item.title || !item.link.startsWith('https://') || !date) return null;
  const summary = shortSummary(item.summary);
  if (summary.split(/\s+/).filter(Boolean).length < minWords) return null;
  return { headline: clip(item.title, headlineMax), summary, link: item.link, date };
}
