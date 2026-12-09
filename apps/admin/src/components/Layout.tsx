import type { ComponentChildren } from 'preact';
import { useLocation } from 'preact-iso';
import { strings } from '@kort-nyhet/shared/strings';
import { useSession } from '../session';

const t = strings.admin;

const NAV = [
  { href: '/', label: t.navCards, adminOnly: false },
  { href: '/kategorier', label: t.navCategories, adminOnly: true },
  { href: '/redaktorer', label: t.navEditors, adminOnly: true },
  { href: '/aktivitet', label: t.navActivity, adminOnly: true },
];

/** Sidebar (Kort plus admin-only pages) and a header with the signed-in email and Logg ut. */
export function Layout({ children }: { children: ComponentChildren }) {
  const { me } = useSession();
  const { path } = useLocation();
  const items = NAV.filter((n) => !n.adminOnly || me.role === 'admin');
  return (
    <div class="shell">
      <aside class="sidebar">
        <a href="/" class="wordmark">{strings.appName}</a>
        <nav aria-label={t.navLabel}>
          {items.map((n) => {
            const active =
              n.href === '/' ? path === '/' || path.startsWith('/kort/') : path === n.href || path.startsWith(n.href + '/');
            return (
              <a key={n.href} href={n.href} class={active ? 'nav-link active' : 'nav-link'} aria-current={active ? 'page' : undefined}>
                {n.label}
              </a>
            );
          })}
        </nav>
      </aside>
      <header class="topbar">
        <span class="who">
          <span class="who-email">{me.email}</span>
          <span class="who-role">{me.role === 'admin' ? t.roleAdmin : t.roleEditor}</span>
        </span>
        {/* target="_top" keeps the router from catching it: a full navigation, where Access clears its session. */}
        <a class="logout" href="/cdn-cgi/access/logout" target="_top">{t.logout}</a>
      </header>
      <main class="content">{children}</main>
    </div>
  );
}
