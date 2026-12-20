// Free stock photos from Pexels for RSS test cards (used by rss.mjs). No Node imports, so the
// reader test suite can import it. Pexels license: free use, no credit required (we still put
// the photographer in the alt text). API: https://www.pexels.com/api/documentation/
// Limits on the free key: 200 requests an hour, 20 000 a month. Each card uses 1-3 searches.

// Common Norwegian words that make poor photo searches.
const STOP = new Set(`og i på av for med til som er det den de en et ei at fra har ikke kan vil skal
etter over under mot om ved nå nye ny nytt får fikk blir ble var være sier sa mer mange flere må
seg sin sitt sine han hun hen dem deg meg oss vi jeg du man denne dette disse hva hvem hvorfor
hvordan når hvor ingen alle alt noe noen bare også enn eller men etter før igjen inn ut opp ned
første andre nytt år dag uke helt mest mindre stor store liten små lang kort fortsatt like
vant tapte går gikk ønsker mener krever åpner lover truer advarer`.split(/\s+/));

// Used when the headline finds nothing. English terms give the best Pexels results.
export const CATEGORY_TERMS = {
  innenriks: 'norway town', utenriks: 'world city', sport: 'sport stadium',
  okonomi: 'finance', kultur: 'concert stage', teknologi: 'technology',
};

const useful = (w) => w.length > 3 && !STOP.has(w) && !/\d/.test(w);

/** Search words from a headline, most specific (longest) first. Capitalised words after the
 *  first are mostly names, which stock photos can't show, so they are left out. The first word
 *  may be a name too (headlines are sentence case), so it only comes last. */
export function searchTerms(headline) {
  const [first = '', ...rest] = headline.replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter(Boolean);
  const words = rest.filter((w) => w === w.toLowerCase() && useful(w)).sort((a, b) => b.length - a.length);
  if (useful(first.toLowerCase())) words.push(first.toLowerCase());
  return [...new Set(words)].slice(0, 3);
}

/** Queries to try in order: two best words, best word, category fallback. */
export function photoQueries(headline, cat) {
  const t = searchTerms(headline);
  const qs = [];
  if (t.length > 1) qs.push({ query: `${t[0]} ${t[1]}`, locale: 'nb-NO' });
  if (t.length) qs.push({ query: t[0], locale: 'nb-NO' });
  if (CATEGORY_TERMS[cat]) qs.push({ query: CATEGORY_TERMS[cat] });
  return qs;
}

/** Alt text in Norwegian with the photographer's credit, at most 200 chars. */
export function photoAlt(p) {
  const credit = ` Foto: ${p.photographer} / Pexels`;
  const desc = (p.alt || 'bilde fra Pexels').replace(/\.$/, '').slice(0, 200 - 25 - credit.length);
  return `Illustrasjonsfoto: ${desc}.${credit}`.slice(0, 200);
}

/** First landscape Pexels photo for the card that isn't in `used` (photo ids), or null.
 *  Returns { id, url, alt }. Throws on a bad key or the hourly limit so the caller can stop. */
export async function findPhoto(key, headline, cat, used, fetchFn = fetch) {
  for (const { query, locale } of photoQueries(headline, cat)) {
    const u = new URL('https://api.pexels.com/v1/search');
    u.search = new URLSearchParams({ query, orientation: 'landscape', per_page: '15', ...(locale && { locale }) }).toString();
    const res = await fetchFn(u, { headers: { authorization: key }, signal: AbortSignal.timeout(15000) });
    if (res.status === 401 || res.status === 403) throw new Error('Pexels refused the API key (check PEXELS_API_KEY)');
    if (res.status === 429) throw new Error('Pexels hourly limit reached (200 searches), try again in an hour');
    if (!res.ok) continue;
    const { photos = [] } = await res.json();
    const p = photos.find((x) => !used.has(x.id) && x.src?.large);
    if (p) {
      used.add(p.id);
      return { id: p.id, url: p.src.large, alt: photoAlt(p), query };
    }
  }
  return null;
}
