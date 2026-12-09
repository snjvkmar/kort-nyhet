import { strings } from '../shared/strings';
import type { Card } from './api';
import { cardUrl } from './store';
import { showToast } from './toast';


/** Native share sheet when available, otherwise copy the link and show a toast. */
export async function shareCard(card: Card) {
  const url = cardUrl(card.id, location.origin);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: card.headline, text: card.headline, url });
      return;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return; // User closed the sheet.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(strings.linkCopied);
  } catch {
    showToast(strings.shareFailed);
  }
}
