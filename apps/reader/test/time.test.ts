import { describe, expect, it } from 'vitest';
import { timeAgo } from '@kort-nyhet/shared/card/time';

const now = Date.parse('2026-12-09T12:00:00Z');
const ago = (s: number) => new Date(now - s * 1000).toISOString();

describe('timeAgo (nb-NO)', () => {
  it('formats recent times', () => {
    expect(timeAgo(ago(10), now)).toBe('nå nettopp');
    expect(timeAgo(ago(20 * 60), now)).toBe('for 20 minutter siden');
    expect(timeAgo(ago(3 * 3600), now)).toBe('for 3 timer siden');
    expect(timeAgo(ago(26 * 3600), now)).toBe('i går');
  });
  it('handles missing dates', () => expect(timeAgo(null, now)).toBe(''));
});
