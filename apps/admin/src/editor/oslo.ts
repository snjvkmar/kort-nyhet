/** Europe/Oslo <-> UTC for <input type="datetime-local">. Pure, so the Worker tests can cover it. */
const TZ = 'Europe/Oslo';

const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Oslo wall time of an instant as "YYYY-MM-DDTHH:mm". */
export function utcToOsloLocal(iso: string | number | Date): string {
  const p = Object.fromEntries(parts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Offset of Oslo from UTC, in minutes, at a given instant (60 or 120). */
function offsetAt(ms: number): number {
  const local = utcToOsloLocal(ms);
  const sec = new Date(ms).getUTCSeconds();
  return Math.round((Date.parse(`${local}:00Z`) + sec * 1000 - ms) / 60000);
}

/**
 * "YYYY-MM-DDTHH:mm" in Oslo time to ISO UTC ("…:00Z"), or null if malformed.
 * A time skipped by the spring DST jump resolves to the hour after.
 */
export function osloLocalToUtc(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const asUtc = Date.parse(`${local}:00Z`);
  if (Number.isNaN(asUtc)) return null;
  let ms = asUtc - offsetAt(asUtc) * 60000;
  ms = asUtc - offsetAt(ms) * 60000;
  return new Date(ms).toISOString().slice(0, 19) + 'Z';
}
