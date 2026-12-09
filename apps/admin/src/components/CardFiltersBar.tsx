import { useEffect, useState } from 'preact/hooks';
import { AdminCardFilter } from '@kort-nyhet/shared/admin-schema';
import { strings } from '@kort-nyhet/shared/strings';
import { useSession } from '../session';
import type { CardFilters } from '../useCards';

const t = strings.admin;

/** Status and category selects plus a debounced headline search. */
export function CardFiltersBar({ value, onChange }: { value: CardFilters; onChange: (f: CardFilters) => void }) {
  const { categories } = useSession();
  const [q, setQ] = useState(value.q ?? '');

  useEffect(() => {
    if (q.trim() === (value.q ?? '')) return;
    const id = setTimeout(() => onChange({ ...value, q: q.trim() || undefined }), 300);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div class="filters">
      <label class="field">
        <span>{t.filterStatus}</span>
        <select
          value={value.status ?? ''}
          onChange={(e) => onChange({ ...value, status: (e.currentTarget.value || undefined) as AdminCardFilter | undefined })}
        >
          <option value="">{t.allStatuses}</option>
          {AdminCardFilter.options.map((s) => (
            <option key={s} value={s}>{t.status[s]}</option>
          ))}
        </select>
      </label>
      <label class="field">
        <span>{t.filterCategory}</span>
        <select value={value.category ?? ''} onChange={(e) => onChange({ ...value, category: e.currentTarget.value || undefined })}>
          <option value="">{t.allCategories}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </label>
      <label class="field field-grow">
        <span>{t.search}</span>
        <input type="search" value={q} maxLength={100} onInput={(e) => setQ(e.currentTarget.value)} />
      </label>
    </div>
  );
}
