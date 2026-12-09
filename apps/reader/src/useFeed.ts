import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';
import { fetchCard, fetchFeed, imageUrl, type Card } from '@kort-nyhet/shared/card/api';
import { showToast } from '@kort-nyhet/shared/card/toast';

/** Fetch the next page when this many cards (or fewer) remain after the current one. */
const PREFETCH_REMAINING = 5;
const PRELOAD_IMAGES = 3;

type State = {
  items: Card[];
  cursor: string | null;
  done: boolean;
  loading: boolean;
  error: boolean;
};

const initial: State = { items: [], cursor: null, done: false, loading: true, error: false };

/** Appends cards whose id is not already in the list (a shared lead card can reappear in a later page). */
const merge = (a: Card[], b: Card[]) => {
  const ids = new Set(a.map((c) => c.id));
  return [...a, ...b.filter((c) => !ids.has(c.id))];
};

/**
 * Paged feed for one category (undefined = "For deg"). With `startId` (/c/:id) that card comes first.
 * Call `seen(i)` when card i is on screen.
 */
export function useFeed(category: string | undefined, startId?: string) {
  const [state, setState] = useState<State>(initial);
  const [generation, setGeneration] = useState(0);
  const inFlight = useRef<AbortController | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const load = useCallback(
    (reset: boolean) => {
      const s = stateRef.current;
      if (!reset && (s.done || inFlight.current)) return;
      inFlight.current?.abort();
      const ctrl = new AbortController();
      inFlight.current = ctrl;
      setState((p) => (reset ? initial : { ...p, loading: true, error: false }));
      const lead =
        reset && startId ? fetchCard(startId, ctrl.signal).catch(() => null) : Promise.resolve(null);
      Promise.all([lead, fetchFeed({ category, cursor: reset ? null : s.cursor }, ctrl.signal)])
        .then(([first, page]) => {
          if (reset && startId && !first && !ctrl.signal.aborted) showToast(strings.cardNotFound, 4000);
          setState((p) => ({
            items: merge(reset ? (first ? [first] : []) : p.items, page.items),
            cursor: page.nextCursor,
            done: !page.nextCursor,
            loading: false,
            error: false,
          }));
        })
        .catch((err: unknown) => {
          if ((err as Error).name === 'AbortError') return;
          setState((p) => ({ ...p, loading: false, error: true }));
        })
        .finally(() => {
          if (inFlight.current === ctrl) inFlight.current = null;
        });
    },
    [category, startId],
  );

  useEffect(() => {
    load(true);
    return () => inFlight.current?.abort();
  }, [load, generation]);

  const seen = useCallback(
    (index: number) => {
      const { items } = stateRef.current;
      for (const card of items.slice(index + 1, index + 1 + PRELOAD_IMAGES)) {
        if (card.image_key) new Image().src = imageUrl(card.image_key);
      }
      if (items.length - 1 - index <= PREFETCH_REMAINING) load(false);
    },
    [load],
  );

  return {
    ...state,
    seen,
    retry: () => load(!stateRef.current.items.length),
    refresh: () => setGeneration((g) => g + 1),
  };
}
