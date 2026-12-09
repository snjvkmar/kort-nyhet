import { useMemo, useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { AdminCardFilter } from '@kort-nyhet/shared/admin-schema';
import type { Card } from '@kort-nyhet/shared/schema';
import { strings } from '@kort-nyhet/shared/strings';
import { api, qs } from '../api';
import { CardFiltersBar } from '../components/CardFiltersBar';
import { CardRow } from '../components/CardRow';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useSession } from '../session';
import { displayStatus } from '../status';
import { showToast } from '../toast';
import { useCards, type CardFilters } from '../useCards';

const t = strings.admin;

/** /: card list. filterable card table. Filters live in the URL so reload and back keep them. */
export function CardsPage() {
  const { me, categories } = useSession();
  const { query, route } = useLocation();
  const filters: CardFilters = {
    status: AdminCardFilter.safeParse(query.status).data,
    category: query.category || undefined,
    q: query.q || undefined,
  };
  const { items, loading, hasMore, loadMore, replace, remove } = useCards(filters);
  const [busy, setBusy] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Card | null>(null);
  const names = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const setFilters = (f: CardFilters) => route(`/${qs(f)}`, true);

  async function act(card: Card, action: 'publish' | 'unpublish') {
    setBusy(card.id);
    try {
      const body = action === 'publish' ? {} : undefined;
      const updated = await api<Card>(`/cards/${card.id}/${action}`, { method: 'POST', body });
      replace(updated, !filters.status || displayStatus(updated) === filters.status);
      showToast(action === 'publish' ? t.published : t.unpublished);
    } catch {
      // Toast already shown.
    } finally {
      setBusy(null);
    }
  }

  async function del(card: Card) {
    setBusy(card.id);
    try {
      await api(`/cards/${card.id}`, { method: 'DELETE' });
      remove(card.id);
      showToast(t.deleted);
    } catch {
      // Toast already shown.
    } finally {
      setBusy(null);
    }
  }

  return (
    <section>
      <div class="page-head">
        <h1>{t.cardsTitle}</h1>
        <a class="btn btn-primary" href="/kort/ny">{t.newCard}</a>
      </div>
      <CardFiltersBar value={filters} onChange={setFilters} />
      <div class="table-wrap">
        <table class="cards">
          <thead>
            <tr>
              <th>{t.colHeadline}</th>
              <th>{t.colCategory}</th>
              <th>{t.colStatus}</th>
              <th>{t.colPublished}</th>
              <th class="col-author">{t.colAuthor}</th>
              <th class="actions">{t.colActions}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((card) => (
              <CardRow
                key={card.id}
                card={card}
                categoryName={names.get(card.category_id) ?? '–'}
                canDelete={me.role === 'admin' || card.status === 'draft'}
                busy={busy === card.id}
                onPublish={() => act(card, 'publish')}
                onUnpublish={() => act(card, 'unpublish')}
                onDelete={() => setToDelete(card)}
              />
            ))}
          </tbody>
        </table>
        {!loading && items.length === 0 && <p class="empty">{t.noCards}</p>}
      </div>
      <div class="list-foot">
        {loading && <span class="muted">{t.loading}</span>}
        {!loading && hasMore && (
          <button type="button" class="btn" onClick={loadMore}>{t.loadMore}</button>
        )}
      </div>
      {toDelete && (
        <ConfirmDialog
          title={t.confirmDeleteTitle}
          body={t.confirmDeleteBody(toDelete.headline)}
          confirmLabel={t.delete}
          onConfirm={() => del(toDelete)}
          onClose={() => setToDelete(null)}
        />
      )}
    </section>
  );
}
