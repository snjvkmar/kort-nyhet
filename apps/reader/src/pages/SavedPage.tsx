import { useRef } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';
import type { Category } from '@kort-nyhet/shared/card/api';
import { useCardKeys } from '../components/cardKeys';
import { NewsCard } from '@kort-nyhet/shared/card/NewsCard';
import { useSaved } from '@kort-nyhet/shared/card/saved';

/** Saved card snapshots, newest saved first, shown as the same snap cards as the feed. */
export function SavedPage({ categories }: { categories: Category[] }) {
  const { list } = useSaved();
  const byId = new Map(categories.map((c) => [c.id, c]));
  const box = useRef<HTMLDivElement>(null);
  useCardKeys(box);
  return (
    <>
      <header class="topbar">
        <div class="topbar-brand topbar-title">
          <h1 class="page-title">{strings.savedTitle}</h1>
        </div>
      </header>
      <main class="feed-wrap">
        <div class="feed" ref={box} role="feed" aria-label={strings.savedTitle}>
          {list.map((card, i) => (
            <NewsCard
              key={card.id}
              card={card}
              category={byId.get(card.category_id)}
              eager={i < 2}
              pos={i + 1}
              size={list.length}
            />
          ))}
          {!list.length && (
            <article class="feed-status" aria-labelledby="saved-empty">
              <h2 id="saved-empty" class="feed-end-title">
                {strings.savedEmpty}
              </h2>
              <p>{strings.savedEmptyHint}</p>
            </article>
          )}
        </div>
      </main>
    </>
  );
}
