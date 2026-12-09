import { useEffect, useRef } from 'preact/hooks';
import { strings } from '../../shared/strings';
import type { Category } from '../api';
import { useFeed } from '../useFeed';
import { NewsCard } from './NewsCard';

type Props = { category?: string; categories: Category[]; refreshKey: number };

/** Vertical scroll-snap feed, one card per screen. Arrow keys move one card. */
export function Feed({ category, categories, refreshKey }: Props) {
  const feed = useFeed(category);
  const box = useRef<HTMLDivElement>(null);
  const byId = new Map(categories.map((c) => [c.id, c]));

  // Re-tap on the active chip: back to top and reload.
  useEffect(() => {
    if (refreshKey === 0) return;
    box.current?.scrollTo({ top: 0 });
    feed.refresh();
  }, [refreshKey]);

  // New category: start at the top.
  useEffect(() => box.current?.scrollTo({ top: 0 }), [category]);

  const currentIndex = () => {
    const el = box.current;
    return el ? Math.round(el.scrollTop / Math.max(1, el.clientHeight)) : 0;
  };

  const { seen, items } = feed;
  const lastSeen = useRef(-1);
  const onScroll = () => {
    const i = currentIndex();
    if (i !== lastSeen.current) seen((lastSeen.current = i));
  };
  useEffect(() => {
    lastSeen.current = -1;
    if (items.length) onScroll();
  }, [items.length, seen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const el = box.current;
      if (!el || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const next = currentIndex() + (e.key === 'ArrowDown' ? 1 : -1);
      el.scrollTo({ top: next * el.clientHeight, behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showStatus = !items.length;
  return (
    <div class="feed" ref={box} onScroll={onScroll}>
      {items.map((card, i) => (
        <NewsCard key={card.id} card={card} category={byId.get(card.category_id)} eager={i < 2} />
      ))}
      {(showStatus || feed.error) && (
        <div class="feed-status" role="status">
          {feed.loading && <p>{strings.loading}</p>}
          {feed.error && (
            <>
              <p>{strings.loadError}</p>
              <button type="button" class="btn" onClick={feed.retry}>
                {strings.retry}
              </button>
            </>
          )}
          {!feed.loading && !feed.error && !items.length && <p>{strings.empty}</p>}
        </div>
      )}
    </div>
  );
}
