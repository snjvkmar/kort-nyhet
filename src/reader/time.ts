import { strings } from '../shared/strings';

const rtf = new Intl.RelativeTimeFormat(strings.locale, { numeric: 'auto' });

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['minute', 60],
  ['hour', 60],
  ['day', 24],
  ['week', 7],
  ['month', 4.345],
  ['year', 12],
];

/** "for 20 minutter siden", "i går", … (nb-NO). */
export function timeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  let value = (Date.parse(iso) - now) / 1000;
  if (Math.abs(value) < 60) return strings.justNow;
  value /= 60;
  for (let i = 1; i < STEPS.length; i++) {
    const [unit] = STEPS[i - 1];
    const size = STEPS[i][1];
    if (Math.abs(value) < size) return rtf.format(Math.round(value), unit);
    value /= size;
  }
  return rtf.format(Math.round(value), 'year');
}
