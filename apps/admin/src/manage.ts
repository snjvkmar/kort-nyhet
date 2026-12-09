/** Pure helpers for the category, editor and activity pages. No DOM or preact, so Worker tests can cover them. */
import { strings } from '@kort-nyhet/shared/strings';

const t = strings.admin;

/** "Kultur & Underholdning" -> "kultur-underholdning"; æ/ø/å become ae/o/a. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

/** Ids with the one at `index` swapped with its neighbour; the same array if it cannot move. */
export function moveId<T>(ids: T[], index: number, dir: -1 | 1): T[] {
  const to = index + dir;
  if (index < 0 || index >= ids.length || to < 0 || to >= ids.length) return ids;
  const next = ids.slice();
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export type AuditText = { label: string; detail: string };

/**
 * Audit action -> nb-NO label plus detail. Actions are "kind" or "kind:arg[:arg]"
 * (category.update:3, editor.role:a@b.no:admin). Unknown kinds show the raw action.
 */
export function describeAction(action: string, categoryName: (id: number) => string | undefined): AuditText {
  const [kind, ...args] = action.split(':');
  const label = t.activity.actions[kind];
  if (!label) return { label: action, detail: '' };
  // Deleted categories are gone, and SQLite may reuse their id, so only updates look the name up.
  if (kind === 'category.update') return { label, detail: categoryName(Number(args[0])) ?? `#${args[0]}` };
  if (kind === 'category.delete') return { label, detail: `#${args[0]}` };
  if (kind === 'editor.add' || kind === 'editor.role') {
    const role = args[1] === 'admin' ? t.roleAdmin : t.roleEditor;
    return { label, detail: `${args[0]} (${role.toLowerCase()})` };
  }
  return { label, detail: args.join(':') };
}
