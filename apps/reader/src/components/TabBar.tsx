import { useLocation } from 'preact-iso';
import { strings } from '@kort-nyhet/shared/strings';
import { BookmarkIcon, FeedIcon, MoreIcon } from '@kort-nyhet/shared/card/Icons';

const tabs = [
  { href: '/', label: strings.tabFeed, Icon: FeedIcon },
  { href: '/lagret', label: strings.tabSaved, Icon: BookmarkIcon },
  { href: '/mer', label: strings.tabMore, Icon: MoreIcon },
];

export function TabBar() {
  const { path } = useLocation();
  const current = (href: string) =>
    href === '/' ? path === '/' || path.startsWith('/k/') || path.startsWith('/c/') : path.startsWith(href);
  return (
    <nav class="tabbar" aria-label={strings.tabsLabel}>
      {tabs.map(({ href, label, Icon }) => (
        <a key={href} href={href} class="tab" aria-current={current(href) ? 'page' : undefined}>
          <Icon />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}
