import type { RefObject } from 'preact';
import { useLayoutEffect } from 'preact/hooks';

/** Steps tried in order until the card text fits (see .card[data-fit] in card.css). */
const MAX_FIT = 3;

/**
 * Small phones: a long summary would push the time and source out of sight. Step the text
 * down (and the picture to 2:1) only for cards that need it, so short cards keep full size.
 */
export function useFitText(ref: RefObject<HTMLElement | null>, text: string) {
  useLayoutEffect(() => {
    const card = ref.current;
    const body = card?.querySelector<HTMLElement>('.card-body');
    if (!card || !body) return;
    const fit = () => {
      for (let level = 0; level <= MAX_FIT; level++) {
        card.dataset.fit = String(level);
        if (body.scrollHeight <= body.clientHeight + 1) break;
      }
    };
    fit();
    // Card size changes (rotation, toolbars) and Mer > Tekststørrelse both need a new fit.
    const resize = new ResizeObserver(fit);
    resize.observe(card);
    const prefs = new MutationObserver(fit);
    prefs.observe(document.documentElement, { attributeFilter: ['data-text'] });
    void document.fonts?.ready.then(fit);
    return () => {
      resize.disconnect();
      prefs.disconnect();
    };
  }, [text]);
}
