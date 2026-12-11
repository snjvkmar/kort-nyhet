import { Fragment } from 'preact';
import { useRef } from 'preact/hooks';
import { strings } from '../strings';
import { imageUrl, type Card, type Category } from './api';
import { useSaved } from './saved';
import { shareCard } from './share';
import { showToast } from './toast';
import { timeAgo } from './time';
import { BottomBar } from './BottomBar';
import { useFitText } from './fit';
import { BookmarkIcon, ShareIcon } from './Icons';

/** Muted Nordic tones for cards without an image, picked by category id. */
const BLOCK_COLOURS = ['#2F5D7C', '#4F6F52', '#8A5A44', '#5C5470', '#3E6A6E', '#7A6A3A'];

type Props = { card: Card; category?: Category; eager?: boolean; pos?: number; size?: number };

export function NewsCard({ card, category, eager, pos, size }: Props) {
  const ref = useRef<HTMLElement>(null);
  useFitText(ref, card.headline + card.summary + (card.author ?? ''));
  const saved = useSaved();
  const isSaved = saved.isSaved(card.id);
  const toggleSave = () => showToast(saved.toggle(card) ? strings.savedToast : strings.unsavedToast);
  const meta = [timeAgo(card.published_at), card.author, card.source_name].filter(Boolean);
  const colour = BLOCK_COLOURS[(card.category_id - 1 + BLOCK_COLOURS.length) % BLOCK_COLOURS.length];

  return (
    <article
      ref={ref}
      class="card"
      aria-labelledby={`h-${card.id}`}
      aria-posinset={pos}
      aria-setsize={pos ? size : undefined}
      tabIndex={pos ? 0 : undefined}
    >
      <div class="card-media" style={card.image_key ? undefined : { background: colour }}>
        {card.image_key ? (
          <img
            src={imageUrl(card.image_key)}
            alt={card.image_alt ?? ''}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
          />
        ) : (
          <span class="card-media-label" aria-hidden="true">
            {category?.name ?? strings.appName}
          </span>
        )}
        <div class="card-actions">
          <button
            type="button"
            class="icon-btn"
            aria-label={isSaved ? strings.unsave : strings.save}
            aria-pressed={isSaved}
            onClick={toggleSave}
          >
            <BookmarkIcon filled={isSaved} />
          </button>
          <button type="button" class="icon-btn" aria-label={strings.share} onClick={() => void shareCard(card)}>
            <ShareIcon />
          </button>
        </div>
      </div>
      <div class="card-body">
        <h2 id={`h-${card.id}`} class="card-headline">
          {card.headline}
        </h2>
        <p class="card-summary">{card.summary}</p>
        <p class="card-meta">
          {meta.map((m, i) => (
            <Fragment key={i}>
              {i > 0 && (
                <>
                  <span class="sep" aria-hidden="true"> | </span>
                  <span class="sr-only">, </span>
                </>
              )}
              <span>{m}</span>
            </Fragment>
          ))}
        </p>
      </div>
      <BottomBar card={card} />
    </article>
  );
}
