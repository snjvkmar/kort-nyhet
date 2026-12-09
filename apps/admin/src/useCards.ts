import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { AdminCardFilter, AdminCardList } from '@kort-nyhet/shared/admin-schema';
import type { Card } from '@kort-nyhet/shared/schema';
import { api, qs } from './api';

export type CardFilters = { status?: AdminCardFilter; category?: string; q?: string };

/** Card list for the given filters with cursor paging; stale responses are dropped. */
export function useCards(filters: CardFilters) {
  const [items, setItems] = useState<Card[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const gen = useRef(0);
  const key = JSON.stringify(filters);

  const load = useCallback(
    async (after: string | null) => {
      const mine = ++gen.current;
      setLoading(true);
      try {
        const res = await api<AdminCardList>(`/cards${qs({ ...filters, cursor: after })}`);
        if (mine !== gen.current) return;
        setItems((prev) => (after ? [...prev, ...res.items] : res.items));
        setCursor(res.nextCursor);
      } catch {
        // The api wrapper already showed a toast.
      } finally {
        if (mine === gen.current) setLoading(false);
      }
    },
    [key],
  );

  useEffect(() => {
    setItems([]);
    setCursor(null);
    load(null);
  }, [load]);

  /** Replace one card in place (after publish/unpublish), or drop it when it no longer matches. */
  const replace = (card: Card, keep: boolean) =>
    setItems((prev) => (keep ? prev.map((c) => (c.id === card.id ? card : c)) : prev.filter((c) => c.id !== card.id)));
  const remove = (id: string) => setItems((prev) => prev.filter((c) => c.id !== id));

  return { items, loading, hasMore: cursor !== null, loadMore: () => cursor && load(cursor), replace, remove };
}
