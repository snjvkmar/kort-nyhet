import { useEffect, useState } from 'preact/hooks';
import type { Category } from '@kort-nyhet/shared/schema';
import { strings } from '@kort-nyhet/shared/strings';

const t = strings.admin;

type Props = {
  cat: Category;
  first: boolean;
  last: boolean;
  busy: boolean;
  onSave: (patch: { name: string; slug: string }) => void;
  onToggle: (active: boolean) => void;
  onMove: (dir: -1 | 1) => void;
};

/** One category: inline name and slug (Lagre when changed), active switch, up/down buttons. */
export function CategoryRow({ cat, first, last, busy, onSave, onToggle, onMove }: Props) {
  const [name, setName] = useState(cat.name);
  const [slug, setSlug] = useState(cat.slug);
  useEffect(() => {
    setName(cat.name);
    setSlug(cat.slug);
  }, [cat.name, cat.slug]);
  const dirty = name.trim() !== cat.name || slug.trim() !== cat.slug;
  const valid = name.trim().length > 0 && /^[a-z0-9-]+$/.test(slug.trim());

  return (
    <tr class={cat.is_active ? undefined : 'inactive'}>
      <td class="order nowrap">
        <button type="button" class="btn btn-sm btn-icon" disabled={busy || first} onClick={() => onMove(-1)} aria-label={t.categories.moveUp(cat.name)}>↑</button>
        <button type="button" class="btn btn-sm btn-icon" disabled={busy || last} onClick={() => onMove(1)} aria-label={t.categories.moveDown(cat.name)}>↓</button>
      </td>
      <td>
        <input value={name} maxLength={40} aria-label={t.categories.name} onInput={(e) => setName(e.currentTarget.value)} />
      </td>
      <td>
        <input value={slug} class="mono" aria-label={t.categories.slug} pattern="[a-z0-9\-]+" onInput={(e) => setSlug(e.currentTarget.value.toLowerCase())} />
      </td>
      <td>
        <label class="switch">
          <input type="checkbox" checked={cat.is_active} disabled={busy} onChange={(e) => onToggle(e.currentTarget.checked)} />
          <span>{t.categories.active}</span>
        </label>
      </td>
      <td class="actions">
        <button type="button" class="btn btn-sm btn-primary" disabled={busy || !dirty || !valid} onClick={() => onSave({ name: name.trim(), slug: slug.trim() })}>
          {t.save}
        </button>
      </td>
    </tr>
  );
}
