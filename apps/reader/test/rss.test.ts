import { describe, expect, it } from 'vitest';
import { countWords, HEADLINE_MAX } from '@kort-nyhet/shared/schema';
// @ts-expect-error plain JS helper shared with scripts/rss.mjs
import { parseFeed, toCard, cardId, shortSummary, clip } from '../../../scripts/rss-parse.mjs';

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
