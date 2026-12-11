import { describe, expect, it } from 'vitest';
import { cropRect, cutsSides } from '../src/editor/crop';
import { emptyForm, toPayload, validate, type FormValues } from '../src/editor/form';
import { osloLocalToUtc, utcToOsloLocal } from '../src/editor/oslo';

describe('Oslo time for scheduling', () => {
  it('converts winter and summer times to UTC', () => {
    expect(osloLocalToUtc('2026-12-10T08:00')).toBe('2026-12-10T07:00:00Z');
    expect(osloLocalToUtc('2026-07-01T08:00')).toBe('2026-07-01T06:00:00Z');
  });
  it('round-trips through the datetime-local value', () => {
    for (const iso of ['2026-12-10T07:00:00Z', '2026-07-01T06:30:00Z', '2026-10-25T03:30:00Z']) {
      expect(osloLocalToUtc(utcToOsloLocal(iso))).toBe(iso);
    }
  });
  it('moves a time inside the spring gap forward and rejects junk', () => {
    expect(osloLocalToUtc('2026-03-29T02:30')).toBe('2026-03-29T01:30:00Z');
    // 02:30 happens twice on the autumn change; the later (CET) one wins.
    expect(osloLocalToUtc('2026-10-25T02:30')).toBe('2026-10-25T01:30:00Z');
    expect(osloLocalToUtc('')).toBeNull();
    expect(osloLocalToUtc('2026-12-10 08:00')).toBeNull();
  });
});

describe('16:9 crop', () => {
  it('cuts the sides of a wide image and caps width at 1200', () => {
    expect(cropRect(4000, 1000)).toEqual({ sx: 1111, sy: 0, sw: 1778, sh: 1000, width: 1200, height: 675 });
    expect(cutsSides(4000, 1000)).toBe(true);
  });
  it('cuts top and bottom of a tall image, following pos', () => {
    expect(cropRect(800, 1000, 0)).toEqual({ sx: 0, sy: 0, sw: 800, sh: 450, width: 800, height: 450 });
    expect(cropRect(800, 1000, 1).sy).toBe(550);
    expect(cutsSides(800, 1000)).toBe(false);
  });
});

describe('card form validation', () => {
  const good: FormValues = {
    ...emptyForm(1),
    headline: 'Ny bru over fjorden',
    summary: 'Kort sammendrag.',
    source_name: 'NRK',
    source_url: 'https://nrk.no/sak',
  };
  it('accepts a valid form and turns empty optionals into null', () => {
    const res = validate({ ...good, teaser: '  ' });
    expect(res.ok).toBe(true);
    expect(toPayload(good)).toMatchObject({ teaser: null, author: null, image_key: null, image_alt: null });
  });
  it('flags missing, too long and non-https fields', () => {
    const res = validate({ ...good, category_id: '', headline: 'x'.repeat(71), source_url: 'http://nrk.no' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors).toEqual({ category_id: 'required', headline: 'tooLong', source_url: 'https' });
  });
  it('blocks summaries over 50 words but allows short ones', () => {
    const long = validate({ ...good, summary: 'ord '.repeat(51) });
    expect(long.ok).toBe(false);
    if (!long.ok) expect(long.errors).toEqual({ summary: 'tooManyWords' });
    expect(validate({ ...good, summary: 'ord '.repeat(50) }).ok).toBe(true);
  });
  it('needs alt text when there is an image', () => {
    const res = validate({ ...good, image_key: '2026/12/a.webp' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors).toEqual({ image_alt: 'altRequired' });
  });
});
