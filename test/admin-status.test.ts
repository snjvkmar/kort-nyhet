import { describe, expect, it } from 'vitest';
import { displayStatus, formatOslo } from '../src/admin/status';

describe('admin card status', () => {
  const now = Date.parse('2026-12-09T12:00:00Z');

  it('shows a published card with a future time as scheduled', () => {
    expect(displayStatus({ status: 'published', published_at: '2026-12-10T08:00:00Z' }, now)).toBe('scheduled');
    expect(displayStatus({ status: 'published', published_at: '2026-12-09T11:59:59Z' }, now)).toBe('published');
  });

  it('keeps draft and archived as they are', () => {
    expect(displayStatus({ status: 'draft', published_at: null }, now)).toBe('draft');
    expect(displayStatus({ status: 'archived', published_at: '2026-12-01T08:00:00Z' }, now)).toBe('archived');
  });

  it('formats times in Oslo time', () => {
    expect(formatOslo('2026-12-09T15:45:00Z')).toBe('09.12.2026, 16:45');
    expect(formatOslo('2026-07-01T10:00:00Z')).toBe('01.07.2026, 12:00');
    expect(formatOslo(null)).toBe('–');
  });
});
