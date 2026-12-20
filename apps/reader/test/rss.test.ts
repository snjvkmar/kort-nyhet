import { describe, expect, it } from 'vitest';
import { countWords, HEADLINE_MAX } from '@kort-nyhet/shared/schema';
// @ts-expect-error plain JS helper shared with scripts/rss.mjs
import { parseFeed, toCard, cardId, shortSummary, clip } from '../../../scripts/rss-parse.mjs';
// @ts-expect-error plain JS helper shared with scripts/rss.mjs
import { searchTerms, photoQueries, photoAlt, findPhoto } from '../../../scripts/stock-photo.mjs';

const RSS = `<?xml version="1.0"?><rss><channel><title>NRK</title>
<item><title><![CDATA[Stengt vei etter ras &amp; snø]]></title><link>https://www.nrk.no/a-1</link>
<description>&lt;p&gt;Veien er stengt i begge retninger.&lt;/p&gt; Mer kommer i kveld.</description>
<pubDate>Thu, 18 Dec 2026 10:15:00 GMT</pubDate><media:content url="https://gfx.nrk.no/x.jpg"/></item>
<item><title>Ingen lenke</title><link>http://example.com/x</link><pubDate>Thu, 18 Dec 2026 10:00:00 GMT</pubDate></item>
</channel></rss>`;
const ATOM = `<feed><entry><title>Ny pressemelding</title><link rel="alternate" href="https://www.regjeringen.no/p/1"/>
<summary>Regjeringen foreslår endringer i loven om offentlige anskaffelser.</summary><updated>2026-12-17T08:00:00+01:00</updated></entry></feed>`;

describe('rss import', () => {
  it('reads RSS items without pictures and drops non-https links', () => {
    const cards = parseFeed(RSS).map((i: unknown) => toCard(i)).filter(Boolean);
    expect(cards).toEqual([{ headline: 'Stengt vei etter ras & snø', summary: 'Veien er stengt i begge retninger. Mer kommer i kveld.',
      link: 'https://www.nrk.no/a-1', date: '2026-12-18T10:15:00Z' }]);
  });

  it('reads Atom entries', () => {
    expect(toCard(parseFeed(ATOM)[0])).toMatchObject({ link: 'https://www.regjeringen.no/p/1', date: '2026-12-17T07:00:00Z' });
  });

  it('keeps text inside the card limits', () => {
    const long = Array.from({ length: 80 }, (_, i) => `ord${i}`).join(' ');
    expect(countWords(shortSummary(long))).toBeLessThanOrEqual(50);
    expect(shortSummary(long).length).toBeLessThanOrEqual(400);
    expect(clip('a '.repeat(60) + 'slutt', HEADLINE_MAX).length).toBeLessThanOrEqual(HEADLINE_MAX);
  });

  it('skips items with an almost empty summary', () => {
    expect(toCard({ title: 'x', link: 'https://a.no', summary: 'Kort.', date: '2026-12-01T00:00:00Z' })).toBeNull();
  });

  it('never dates a card in the future', () => {
    const item = { title: 'x', link: 'https://a.no', summary: 'en to tre fire fem seks sju åtte', date: 'Fri, 01 Jan 2100 00:00:00 GMT' };
    expect(Date.parse(toCard(item).date)).toBeLessThanOrEqual(Date.now());
  });

  it('gives the same 26-char id for the same link', async () => {
    const id = await cardId('https://www.nrk.no/a-1');
    expect(id).toHaveLength(26);
    expect(await cardId('https://www.nrk.no/a-1')).toBe(id);
  });
});

describe('rss stock photos', () => {
  it('builds searches from headline words, skipping names and filler words', () => {
    expect(searchTerms('Støre lover nye boliger i Oslo etter flommen')).toEqual(['boliger', 'flommen', 'støre']);
    expect(photoQueries('Ras stengte veien', 'innenriks')).toEqual([
      { query: 'stengte veien', locale: 'nb-NO' }, { query: 'stengte', locale: 'nb-NO' }, { query: 'norway town' }]);
  });

  it('keeps alt text under 200 chars with the photographer credit', () => {
    const alt = photoAlt({ alt: 'x'.repeat(300), photographer: 'Kari Nordmann' });
    expect(alt.length).toBeLessThanOrEqual(200);
    expect(alt).toMatch(/^Illustrasjonsfoto: x+\. Foto: Kari Nordmann \/ Pexels$/);
  });

  it('picks an unused photo, falls through empty searches and stops on a bad key', async () => {
    const urls: string[] = [];
    const fake = async (u: URL) => {
      urls.push(u.searchParams.get('query') ?? '');
      const photos = urls.length === 1 ? [] : [{ id: 1, alt: 'Fotball', photographer: 'A', src: { large: 'https://images.pexels.com/1.jpeg' } },
        { id: 2, alt: '', photographer: 'B', src: { large: 'https://images.pexels.com/2.jpeg' } }];
      return new Response(JSON.stringify({ photos }));
    };
    const used = new Set([1]);
    const p = await findPhoto('k', 'Brann vant cupfinalen', 'sport', used, fake);
    expect(urls).toEqual(['cupfinalen brann', 'cupfinalen']);
    expect(p).toMatchObject({ id: 2, url: 'https://images.pexels.com/2.jpeg', alt: 'Illustrasjonsfoto: bilde fra Pexels. Foto: B / Pexels' });
    expect(used.has(2)).toBe(true);
    await expect(findPhoto('bad', 'Ras', 'sport', used, async () => new Response('', { status: 401 }))).rejects.toThrow(/API key/);
  });
});
