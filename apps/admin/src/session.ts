import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Category } from '@kort-nyhet/shared/schema';

export type Me = { email: string; role: 'editor' | 'admin' };

/** The signed-in editor and the category list, loaded once by the shell; the Kategorier page keeps the list fresh. */
export type Session = { me: Me; categories: Category[]; setCategories: (c: Category[]) => void };

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside the admin shell');
  return s;
}
