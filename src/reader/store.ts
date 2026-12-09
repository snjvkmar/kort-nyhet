/** Pure localStorage helpers (no DOM or Preact), so the Worker test suite can cover them. */
import type { Card } from '../shared/schema';

/** Saved cards are full snapshots, so /lagret works offline and after a card is unpublished. */
export type SavedCard = Card & { saved_at: string };

export const SAVED_KEY = 'kn.saved.v1';
const MAX = 200;

export type KV = { getItem(key: string): string | null; setItem(key: string, value: string): void };

export function readSaved(store: KV): SavedCard[] {
  try {
    const raw = JSON.parse(store.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((c) => c && typeof c.id === 'string') : [];
  } catch {
    return [];
  }
}

/** Adds the card (newest first) or removes it if already saved. Returns the new list. */
export function toggleSaved(store: KV, card: Card, now = new Date()): SavedCard[] {
  const list = readSaved(store);
  const next = list.some((c) => c.id === card.id)
    ? list.filter((c) => c.id !== card.id)
    : [{ ...card, saved_at: now.toISOString() }, ...list].slice(0, MAX);
  try {
    store.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    return list; // Storage full or blocked: keep the old list.
  }
  return next;
}


/** Reader preferences (Mer page), stored in localStorage and applied as attributes on <html>. */
export type Theme = 'system' | 'light' | 'dark';
export type TextSize = 'normal' | 'large';
export type Prefs = { theme: Theme; text: TextSize };

export const PREFS_KEY = 'kn.prefs.v1';
export const defaultPrefs: Prefs = { theme: 'system', text: 'normal' };

export function parsePrefs(raw: string | null): Prefs {
  try {
    const p = JSON.parse(raw ?? '{}') as Partial<Prefs>;
    return {
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : 'system',
      text: p.text === 'large' ? 'large' : 'normal',
    };
  } catch {
    return defaultPrefs;
  }
}


export const cardUrl = (id: string, origin: string) => `${origin}/c/${id}`;
