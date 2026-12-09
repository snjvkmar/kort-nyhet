import { useEffect, useState } from 'preact/hooks';
import type { Card } from './api';
import { SAVED_KEY, readSaved, toggleSaved, type KV, type SavedCard } from './store';

export type { SavedCard };

// In-page subscribers so every card and the Lagret page stay in sync.
const listeners = new Set<(list: SavedCard[]) => void>();
const storage = (): KV | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export function useSaved() {
  const [list, setList] = useState<SavedCard[]>(() => {
    const s = storage();
    return s ? readSaved(s) : [];
  });
  useEffect(() => {
    listeners.add(setList);
    const onStorage = (e: StorageEvent) => {
      const s = storage();
      if (e.key === SAVED_KEY && s) setList(readSaved(s));
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(setList);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  /** Returns true if the card is saved after the toggle. */
  const toggle = (card: Card) => {
    const s = storage();
    if (!s) return false;
    const next = toggleSaved(s, card);
    listeners.forEach((l) => l(next));
    return next.some((c) => c.id === card.id);
  };
  return { list, isSaved: (id: string) => list.some((c) => c.id === id), toggle };
}
