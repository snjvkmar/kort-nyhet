import type { Card } from '@kort-nyhet/shared/schema';
import type { AdminCardFilter } from '@kort-nyhet/shared/admin-schema';

/** Status as editors see it: a published card with a future time is "scheduled". */
export function displayStatus(card: Pick<Card, 'status' | 'published_at'>, now = Date.now()): AdminCardFilter {
  if (card.status === 'published' && card.published_at && Date.parse(card.published_at) > now) return 'scheduled';
  return card.status;
}

const fmt = new Intl.DateTimeFormat('nb-NO', { timeZone: 'Europe/Oslo', dateStyle: 'short', timeStyle: 'short' });

/** "09.12.2026, 16:45" in Oslo time, or "–". */
export function formatOslo(iso: string | null) {
  return iso ? fmt.format(new Date(iso)) : '–';
}
