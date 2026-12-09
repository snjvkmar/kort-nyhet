import { describe, expect, it } from 'vitest';
import { describeAction, moveId, slugify } from '../src/admin/manage';

describe('slugify', () => {
  it('lowercases, maps æøå and joins words with dashes', () => {
    expect(slugify('Økonomi')).toBe('okonomi');
    expect(slugify('Kultur & Underholdning')).toBe('kultur-underholdning');
    expect(slugify('  Blåbær og Café ')).toBe('blabaer-og-cafe');
    expect(slugify('!!!')).toBe('');
  });
});

describe('moveId', () => {
  it('swaps with the neighbour and ignores moves past either end', () => {
    expect(moveId([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(moveId([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
    const ids = [1, 2, 3];
    expect(moveId(ids, 0, -1)).toBe(ids);
    expect(moveId(ids, 2, 1)).toBe(ids);
  });
});

describe('describeAction', () => {
  const cat = (id: number) => (id === 3 ? 'Sport' : undefined);
  it('turns audit actions into nb-NO text', () => {
    expect(describeAction('card.publish', cat)).toEqual({ label: 'Publiserte kort', detail: '' });
    expect(describeAction('category.update:3', cat)).toEqual({ label: 'Endret kategori', detail: 'Sport' });
    expect(describeAction('category.delete:3', cat).detail).toBe('#3');
    expect(describeAction('editor.role:a@b.no:admin', cat)).toEqual({ label: 'Endret rolle for', detail: 'a@b.no (administrator)' });
    expect(describeAction('category.create:helse', cat).detail).toBe('helse');
  });
  it('shows unknown actions as they are', () => {
    expect(describeAction('something.new:x', cat)).toEqual({ label: 'something.new:x', detail: '' });
  });
});
