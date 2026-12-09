import type { Card, Category, FeedResponse } from '../shared/schema';

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.json()) as T;
}

export const fetchCategories = (signal?: AbortSignal) =>
  getJson<{ items: Category[] }>('/api/categories', signal).then((r) => r.items);

export function fetchFeed(opts: { category?: string; cursor?: string | null }, signal?: AbortSignal) {
  const q = new URLSearchParams();
  if (opts.category) q.set('category', opts.category);
  if (opts.cursor) q.set('cursor', opts.cursor);
  const qs = q.toString();
  return getJson<FeedResponse>(`/api/feed${qs ? `?${qs}` : ''}`, signal);
}

export const fetchCard = (id: string, signal?: AbortSignal) => getJson<Card>(`/api/cards/${encodeURIComponent(id)}`, signal);

export const imageUrl = (key: string) => `/img/${key.split('/').map(encodeURIComponent).join('/')}`;

export type { Card, Category };
