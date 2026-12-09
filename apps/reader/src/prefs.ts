import { PREFS_KEY, defaultPrefs, parsePrefs, type Prefs } from '@kort-nyhet/shared/card/store';

export type { Prefs };

export function loadPrefs(): Prefs {
  try {
    return parsePrefs(localStorage.getItem(PREFS_KEY));
  } catch {
    return defaultPrefs;
  }
}

export function applyPrefs(p: Prefs) {
  const root = document.documentElement;
  if (p.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = p.theme;
  root.dataset.text = p.text;
}

export function savePrefs(p: Prefs) {
  applyPrefs(p);
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    // Private mode: the choice still applies for this visit.
  }
}

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
