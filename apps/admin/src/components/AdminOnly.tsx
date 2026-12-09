import type { ComponentChildren } from 'preact';
import { strings } from '@kort-nyhet/shared/strings';
import { useSession } from '../session';

/** Renders children for admins only; the API enforces the same rule (403 for editors). */
export function AdminOnly({ children }: { children: ComponentChildren }) {
  const { me } = useSession();
  if (me.role !== 'admin') return <p class="muted">{strings.admin.adminOnly}</p>;
  return <>{children}</>;
}
