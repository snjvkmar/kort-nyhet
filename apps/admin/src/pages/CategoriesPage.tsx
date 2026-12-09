import { useState } from 'preact/hooks';
import type { Category } from '@kort-nyhet/shared/schema';
import { strings } from '@kort-nyhet/shared/strings';
import { api } from '../api';
import { AdminOnly } from '../components/AdminOnly';
import { CategoryRow } from '../components/CategoryRow';
import { moveId, slugify } from '../manage';
import { useSession } from '../session';
import { showToast } from '../toast';

const t = strings.admin;
const tc = t.categories;

/** /kategorier: add, rename, change slug, toggle active, reorder. Writes update the shared session list. */
function Categories() {
  const { categories: cats, setCategories } = useSession();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const newSlug = slugTouched ? slug : slugify(name);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch {
      // Toast already shown.
    } finally {
      setBusy(false);
    }
  }

  // Optimistic, so the active switch flips at once; the old list comes back if the API refuses.
  const update = (id: number, patch: Partial<Category>, msg: string) =>
    run(async () => {
      setCategories(cats.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      try {
        const saved = await api<Category>(`/categories/${id}`, { method: 'PUT', body: patch });
        setCategories(cats.map((c) => (c.id === id ? saved : c)));
        showToast(msg);
      } catch (e) {
        setCategories(cats);
        throw e;
      }
    });

  const move = (i: number, dir: -1 | 1) =>
    run(async () => {
      const ids = moveId(cats.map((c) => c.id), i, dir);
      await api('/categories/reorder', { method: 'POST', body: { ids } });
      setCategories(ids.map((id, n) => ({ ...cats.find((c) => c.id === id)!, sort_order: n + 1 })));
    });

  const add = (e: Event) => {
    e.preventDefault();
    run(async () => {
      const created = await api<Category>('/categories', { method: 'POST', body: { name: name.trim(), slug: newSlug } });
      setCategories([...cats, created]);
      setName('');
      setSlug('');
      setSlugTouched(false);
      showToast(tc.added);
    });
  };

  return (
    <section>
      <div class="page-head">
        <h1>{tc.title}</h1>
      </div>
      <p class="page-hint">{tc.hint}</p>
      <div class="table-wrap">
        <table class="cards manage">
          <thead>
            <tr>
              <th>{tc.order}</th>
              <th>{tc.name}</th>
              <th>{tc.slug}</th>
              <th>{tc.active}</th>
              <th class="actions"><span class="sr-only">{t.colActions}</span></th>
            </tr>
          </thead>
          <tbody>
            {cats.map((cat, i) => (
              <CategoryRow
                key={cat.id}
                cat={cat}
                first={i === 0}
                last={i === cats.length - 1}
                busy={busy}
                onMove={(dir) => move(i, dir)}
                onToggle={(on) => update(cat.id, { is_active: on }, on ? tc.activated : tc.deactivated)}
                onSave={(patch) => update(cat.id, patch, tc.saved)}
              />
            ))}
          </tbody>
        </table>
        {cats.length === 0 && <p class="empty">{tc.empty}</p>}
      </div>
      <form class="add-form" onSubmit={add}>
        <label class="field field-grow">
          {tc.name}
          <input value={name} maxLength={40} required onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <label class="field field-grow">
          {tc.slug}
          <input
            value={newSlug}
            class="mono"
            required
            pattern="[a-z0-9\-]+"
            title={tc.slugHint}
            onInput={(e) => {
              setSlugTouched(true);
              setSlug(e.currentTarget.value.toLowerCase());
            }}
          />
        </label>
        <button type="submit" class="btn btn-primary" disabled={busy || !name.trim() || !newSlug}>{tc.add}</button>
      </form>
    </section>
  );
}

export const CategoriesPage = () => (
  <AdminOnly>
    <Categories />
  </AdminOnly>
);
