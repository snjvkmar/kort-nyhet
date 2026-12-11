import { describe, expect, it } from 'vitest';
import { countWords, HEADLINE_MAX, SUMMARY_WORDS } from '@kort-nyhet/shared/schema';
import demo from '../../../seed/demo/cards.json';

// Demo cards should show what a good card looks like on a phone.
describe('demo cards', () => {
  it.each(demo.map((c) => [c.slug, c] as const))('%s fits the mobile text limits', (_, c) => {
    expect(c.h.length).toBeLessThanOrEqual(HEADLINE_MAX);
    expect(countWords(c.s)).toBeGreaterThanOrEqual(SUMMARY_WORDS.min);
    expect(countWords(c.s)).toBeLessThanOrEqual(SUMMARY_WORDS.max);
    expect(c.s.length).toBeLessThanOrEqual(400);
  });
});
