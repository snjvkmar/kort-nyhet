import '@kort-nyhet/shared/card/card.css';
import type { Card, Category } from '@kort-nyhet/shared/schema';
import { strings } from '@kort-nyhet/shared/strings';
import { NewsCard } from '@kort-nyhet/shared/card/NewsCard';

const t = strings.admin.editor;

/**
 * Phone-sized preview using the reader's own card. `inert` keeps its save/share buttons and the
 * publisher link from doing anything here (saving would land in this browser's reader list).
 */
export function CardPreview({ card, category }: { card: Card; category?: Category }) {
  return (
    <aside class="preview" aria-label={t.preview}>
      <p class="preview-title">{t.preview} <span class="muted">· {t.previewHint}</span></p>
      <div class="phone" inert>
        <NewsCard card={card} category={category} eager />
      </div>
    </aside>
  );
}
