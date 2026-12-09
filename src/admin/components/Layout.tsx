import type { ComponentChildren } from 'preact';
import { useLocation } from 'preact-iso';
import { strings } from '../../shared/strings';
import { useSession } from '../session';

const t = strings.admin;

const NAV = [
  { href: '/admin/kort', label: t.navCards, adminOnly: false },
  { href: '/admin/kategorier', label: t.navCategories, adminOnly: true },
  { href: '/admin/redaktorer', label: t.navEditors, adminOnly: true },
  { href: '/admin/aktivitet', label: t.navActivity, adminOnly: true },
];

/** Sidebar (Kort plus admin-only pages) and a header with the signed-in email and Logg ut. */
export function Layout({ children }: { children: ComponentChildren }) {
  const { me } = useSession();
  const { path } = useLocation();
  const items = NAV.filter((n) => !n.adminOnly || me.role === 'admin');
  return (
    <div class="shell">
      <aside class="sidebar">
        <a href="/admin/kort" class="wordmark">{strings.appName}</a>
        <nav aria-label={t.navLabel}>
          {items.map((n) => {
            const active = path === n.href || path.startsWith(n.href + '/');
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
        {/* Outside the /admin router scope, so a full navigation: Access clears its session there. */}
        <a class="logout" href="/cdn-cgi/access/logout">{t.logout}</a>
      </header>
      <main class="content">{children}</main>
    </div>
  );
}
