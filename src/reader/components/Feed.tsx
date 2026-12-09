import { useEffect, useRef } from 'preact/hooks';
import { strings } from '../../shared/strings';
import type { Category } from '../api';
import { reducedMotion } from '../prefs';
import { noteCardViewed } from '../pwa';
import { useOnline } from '../toast';
import { useFeed } from '../useFeed';
import { NewsCard } from './NewsCard';

type Props = { category?: string; startId?: string; categories: Category[]; refreshKey: number };

const scrollTo = (el: HTMLElement | null, top: number) =>
  el?.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });

/** Vertical scroll-snap feed, one card per screen. Arrow keys move one card. */
export function Feed({ category, startId, categories, refreshKey }: Props) {
  const feed = useFeed(category, startId);
  const box = useRef<HTMLDivElement>(null);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const online = useOnline();

  // Re-tap on the active chip: back to top and reload.
  useEffect(() => {
    if (refreshKey === 0) return;
    box.current?.scrollTo({ top: 0 });
    feed.refresh();
  }, [refreshKey]);

  // New category or shared card: start at the top.
  useEffect(() => box.current?.scrollTo({ top: 0 }), [category, startId]);

  // Back online after a failed load: try again.
  useEffect(() => {
    if (online && feed.error) feed.retry();
  }, [online]);

  const currentIndex = () => {
    const el = box.current;
    return el ? Math.round(el.scrollTop / Math.max(1, el.clientHeight)) : 0;
  };

  const { seen, items } = feed;
  const lastSeen = useRef(-1);
  const onScroll = () => {
    const i = currentIndex();
    if (i === lastSeen.current) return;
    seen((lastSeen.current = i));
    noteCardViewed(items[i]?.id);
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
      scrollTo(el, (currentIndex() + (e.key === 'ArrowDown' ? 1 : -1)) * el.clientHeight);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showStatus = !items.length || feed.error;
  return (
    <div class="feed" ref={box} onScroll={onScroll}>
      {items.map((card, i) => (
        <NewsCard key={card.id} card={card} category={byId.get(card.category_id)} eager={i < 2} />
      ))}
      {showStatus && (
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
          {!feed.loading && !feed.error && <p>{strings.empty}</p>}
        </div>
      )}
      {feed.done && items.length > 0 && !feed.error && (
        <div class="feed-status feed-end">
          <p class="feed-end-title">{strings.upToDateTitle}</p>
          <p>{strings.upToDateBody}</p>
          <button type="button" class="btn" onClick={() => scrollTo(box.current, 0)}>
            {strings.backToTop}
          </button>
        </div>
      )}
    </div>
  );
}
