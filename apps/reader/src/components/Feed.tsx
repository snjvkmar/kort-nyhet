import { useEffect, useRef } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';
import type { Category } from '@kort-nyhet/shared/card/api';
import { noteCardViewed } from '../pwa';
import { useOnline } from '@kort-nyhet/shared/card/toast';
import { useFeed } from '../useFeed';
import { cardIndex, scrollFeed, useCardKeys } from './cardKeys';
import { NewsCard } from '@kort-nyhet/shared/card/NewsCard';

type Props = { category?: string; startId?: string; categories: Category[]; refreshKey: number };

/** Vertical scroll-snap feed (role=feed), one card per screen. Arrow/Page keys move one card. */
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

  const currentIndex = () => (box.current ? cardIndex(box.current) : 0);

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

  useCardKeys(box);

  const showStatus = !items.length || feed.error;
  return (
    <div
      class="feed"
      ref={box}
      onScroll={onScroll}
      role="feed"
      aria-label={strings.feedLabel}
      aria-busy={feed.loading}
    >
      {items.map((card, i) => (
        <NewsCard
          key={card.id}
          card={card}
          category={byId.get(card.category_id)}
          eager={i < 2}
          pos={i + 1}
          size={feed.done ? items.length : -1}
        />
      ))}
      {showStatus && (
        <article class="feed-status" tabIndex={-1} aria-label={strings.feedLabel}>
          <div role="status">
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
        </article>
      )}
      {feed.done && items.length > 0 && !feed.error && (
        <article class="feed-status feed-end" tabIndex={-1} aria-labelledby="feed-end-title">
          <h2 id="feed-end-title" class="feed-end-title">
            {strings.upToDateTitle}
          </h2>
          <p>{strings.upToDateBody}</p>
          <button type="button" class="btn" onClick={() => scrollFeed(box.current, 0)}>
            {strings.backToTop}
          </button>
        </article>
      )}
    </div>
  );
}
