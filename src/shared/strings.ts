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

  // Save and share
  unsave: 'Fjern fra lagret',
  savedToast: 'Lagret',
  unsavedToast: 'Fjernet fra lagret',
  linkCopied: 'Lenken er kopiert',
  shareFailed: 'Kunne ikke dele lenken',
  cardNotFound: 'Fant ikke saken. Her er de siste nyhetene.',

  // Feed states
  upToDateTitle: 'Du er à jour',
  upToDateBody: 'Du har sett alle de nyeste sakene. Kom tilbake senere.',
  backToTop: 'Til toppen',
  offline: 'Du er frakoblet. Viser det som allerede er lastet.',

  // Lagret
  savedTitle: 'Lagret',
  savedEmpty: 'Du har ingen lagrede saker ennå.',
  savedEmptyHint: 'Trykk på bokmerket på en sak for å lagre den her.',

  // Mer
  moreTitle: 'Mer',
  themeLabel: 'Utseende',
  themeSystem: 'System',
  themeLight: 'Lyst',
  themeDark: 'Mørkt',
  textSizeLabel: 'Tekststørrelse',
  textNormal: 'Normal',
  textLarge: 'Stor',
  aboutTitle: 'Om kort nyhet',
  aboutBody:
    'kort nyhet gir deg dagens viktigste saker som korte kort. Redaksjonen skriver et kort sammendrag, og du leser hele saken hos utgiveren.',
  installTitle: 'Legg til på iPhone',
  installSteps: [
    'Åpne kortnyhet.no i Safari.',
    'Trykk på Del-knappen (firkanten med pil opp).',
    'Velg «Legg til på Hjem-skjerm».',
    'Trykk «Legg til». Appen ligger nå på hjemskjermen.',
  ],

  // PWA
  updateAvailable: 'Ny versjon',
  updateNow: 'Oppdater',
  installApp: 'Installer appen',
  installDismiss: 'Ikke nå',
} as const;
