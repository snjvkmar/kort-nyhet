import { useEffect, useRef } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';
import type { Category } from '@kort-nyhet/shared/card/api';

type Props = {
  categories: Category[];
  active: string | undefined;
  onSelect: (slug: string | undefined) => void;
};

/** Sticky, horizontally scrolling chips. "For deg" (all categories) first. */
export function CategorySlider({ categories, active, onSelect }: Props) {
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    nav.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [active, categories]);

  const chips = [{ slug: undefined, name: strings.forYou }, ...categories];
  return (
    <nav class="slider" ref={nav} aria-label={strings.categoriesLabel}>
      {chips.map((c) => (
        <button
          key={c.slug ?? ''}
          type="button"
          class="chip"
          aria-current={c.slug === active ? 'page' : undefined}
          onClick={() => onSelect(c.slug)}
        >
          {c.name}
        </button>
      ))}
    </nav>
  );
}
