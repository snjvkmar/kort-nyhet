import { describe, expect, it } from 'vitest';
import { cardUrl, parsePrefs, readSaved, toggleSaved } from '@kort-nyhet/shared/card/store';
import type { Card } from '@kort-nyhet/shared/schema';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const card = (id: string) => ({ id: id.padEnd(26, '0'), headline: id }) as Card;

describe('saved cards', () => {
  it('toggles snapshots, newest first', () => {
    const s = memory();
    toggleSaved(s, card('A'));
    toggleSaved(s, card('B'));
    expect(readSaved(s).map((c) => c.headline)).toEqual(['B', 'A']);
    expect(readSaved(s)[0].saved_at).toMatch(/Z$/);
    toggleSaved(s, card('A'));
    expect(readSaved(s).map((c) => c.headline)).toEqual(['B']);
  });
  it('survives bad storage', () => {
    const s = memory();
    s.setItem('kn.saved.v1', '{oops');
    expect(readSaved(s)).toEqual([]);
  });
});

describe('prefs and share url', () => {
  it('parses prefs with safe defaults', () => {
    expect(parsePrefs(null)).toEqual({ theme: 'system', text: 'normal' });
    expect(parsePrefs('{"theme":"dark","text":"large"}')).toEqual({ theme: 'dark', text: 'large' });
    expect(parsePrefs('{"theme":"neon"}').theme).toBe('system');
    expect(parsePrefs('nope')).toEqual({ theme: 'system', text: 'normal' });
  });
  it('builds /c/:id links', () => {
    expect(cardUrl('01ABC', 'https://kortnyhet.no')).toBe('https://kortnyhet.no/c/01ABC');
  });
});
