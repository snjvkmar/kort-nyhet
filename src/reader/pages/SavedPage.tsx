import { strings } from '../../shared/strings';
import type { Category } from '../api';
import { NewsCard } from '../components/NewsCard';
import { useSaved } from '../saved';

/** Saved card snapshots, newest saved first, shown as the same snap cards as the feed. */
export function SavedPage({ categories }: { categories: Category[] }) {
  const { list } = useSaved();
  const byId = new Map(categories.map((c) => [c.id, c]));
  return (
    <>
      <header class="topbar">
        <div class="topbar-brand topbar-title">
          <h1 class="page-title">{strings.savedTitle}</h1>
        </div>
      </header>
      <main class="feed-wrap">
        <div class="feed">
          {list.map((card, i) => (
            <NewsCard key={card.id} card={card} category={byId.get(card.category_id)} eager={i < 2} />
          ))}
          {!list.length && (
            <div class="feed-status" role="status">
              <p class="feed-end-title">{strings.savedEmpty}</p>
              <p>{strings.savedEmptyHint}</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
