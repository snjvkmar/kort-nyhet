import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { fetchFeed, imageUrl, type Card } from './api';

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

/** Paged feed for one category (undefined = "For deg"). Call `seen(i)` when card i is on screen. */
export function useFeed(category: string | undefined) {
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
      fetchFeed({ category, cursor: reset ? null : s.cursor }, ctrl.signal)
        .then((page) => {
          setState((p) => ({
            items: reset ? page.items : [...p.items, ...page.items],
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
    [category],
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
    retry: () => load(false),
    refresh: () => setGeneration((g) => g + 1),
  };
}
