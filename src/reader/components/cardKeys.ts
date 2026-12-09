import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import { reducedMotion } from '../prefs';

const STEP: Record<string, number> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };

/** Index of the card that fills the snap feed right now. */
export const cardIndex = (el: HTMLElement) => Math.round(el.scrollTop / Math.max(1, el.clientHeight));

export const scrollFeed = (el: HTMLElement | null, top: number) =>
  el?.scrollTo({ top, behavior: reducedMotion() ? 'auto' : 'smooth' });

/**
 * Arrow and Page keys move one card (ARIA feed pattern): focus moves to the next article
 * so screen readers read it, and the feed scrolls to it.
 */
export function useCardKeys(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = STEP[e.key];
      const el = box.current;
      if (!step || !el || e.altKey || e.metaKey || e.ctrlKey) return;
      if ((e.target as Element | null)?.closest?.('input, select, textarea, [contenteditable]')) return;
      e.preventDefault();
      const items = el.querySelectorAll<HTMLElement>(':scope > article');
      const i = Math.max(0, Math.min(items.length - 1, cardIndex(el) + step));
      items[i]?.focus({ preventScroll: true });
      scrollFeed(el, i * el.clientHeight);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
