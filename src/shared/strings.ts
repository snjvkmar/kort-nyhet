// All UI text (nb-NO). Add new strings here, never inline in components.
export const strings = {
  appName: 'kort nyhet',
  adminTitle: 'kort nyhet – redaksjon',
  locale: 'nb-NO',

  categoriesLabel: 'Kategorier',
  forYou: 'For deg',

  tabFeed: 'Feed',
  tabSaved: 'Lagret',
  tabMore: 'Mer',
  tabsLabel: 'Hovedmeny',

  save: 'Lagre',
  share: 'Del',
  readMoreAt: (source: string) => `Les hele saken hos ${source}`,
  tapToRead: 'Trykk for å lese mer',
  justNow: 'nå nettopp',

  loading: 'Laster nyheter …',
  loadError: 'Kunne ikke laste nyhetene.',
  retry: 'Prøv igjen',
  empty: 'Ingen nyheter her ennå.',
  comingSoon: 'Kommer snart.',
} as const;
