import { strings } from '../../shared/strings';
import type { Card } from '../api';
import { ArrowIcon } from './Icons';

/** Whole bar links to the publisher's article. */
export function BottomBar({ card }: { card: Card }) {
  return (
    <a class="bottombar" href={card.source_url} target="_blank" rel="noopener">
      <span class="bottombar-text">
        <span class="bottombar-title">{card.teaser || strings.readMoreAt(card.source_name)}</span>
        <span class="bottombar-sub">{strings.tapToRead}</span>
      </span>
      <span class="sr-only">{strings.opensNewTab}</span>
      <ArrowIcon />
    </a>
  );
}
