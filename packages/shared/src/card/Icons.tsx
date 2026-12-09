// Inline stroke icons (24 px grid, currentColor). No icon dependency.
import type { ComponentChildren } from 'preact';
type P = { size?: number; filled?: boolean };

const svg = (size: number, d: ComponentChildren) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {d}
  </svg>
);

export const BookmarkIcon = ({ size = 20, filled }: P) =>
  svg(size, <path d="M6 3h12v18l-6-4-6 4z" fill={filled ? 'currentColor' : 'none'} />);

export const ShareIcon = ({ size = 20 }: P) =>
  svg(size, <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />);

export const FeedIcon = ({ size = 22 }: P) =>
  svg(size, <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>);

export const MoreIcon = ({ size = 22 }: P) =>
  svg(size, <><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>);

export const ArrowIcon = ({ size = 18 }: P) => svg(size, <path d="M7 17 17 7M8 7h9v9" />);
