import { createContext, render } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import { LocationProvider, Route, Router, useLocation, useRoute } from 'preact-iso';
import '@kort-nyhet/shared/theme.css';
import './reader.css';
import '@kort-nyhet/shared/card/card.css';
import './more.css';
import './pwa.css';
import { strings } from '@kort-nyhet/shared/strings';
import { fetchCategories, type Category } from '@kort-nyhet/shared/card/api';
import { CategorySlider } from './components/CategorySlider';
import { Feed } from './components/Feed';
import { TabBar } from './components/TabBar';
import { MorePage } from './pages/MorePage';
import { SavedPage } from './pages/SavedPage';
import { applyPrefs, loadPrefs } from './prefs';
import { PwaNotices } from './pwa';
import { useOnline, useToast } from '@kort-nyhet/shared/card/toast';

applyPrefs(loadPrefs());

const Categories = createContext<Category[]>([]);

function FeedPage() {
  const categories = useContext(Categories);
  const { params } = useRoute();
  const { route } = useLocation();
  const active = params.slug as string | undefined;
  const startId = params.id as string | undefined;
  const [refreshKey, setRefreshKey] = useState(0);

  const select = (slug: string | undefined) => {
    if (slug === active && !startId) setRefreshKey((k) => k + 1);
    else route(slug ? `/k/${slug}` : '/');
  };

  return (
    <>
      <header class="topbar">
        <div class="topbar-brand">
          <h1 class="wordmark">{strings.appName}</h1>
        </div>
        <CategorySlider categories={categories} active={active} onSelect={select} />
      </header>
      <main class="feed-wrap">
        <Feed category={active} startId={startId} categories={categories} refreshKey={refreshKey} />
      </main>
    </>
  );
}

function Saved() {
  return <SavedPage categories={useContext(Categories)} />;
}

function Notices() {
  const online = useOnline();
  const toast = useToast();
  return (
    <>
      {!online && (
        <p class="offline-banner" role="status">
          {strings.offline}
        </p>
      )}
      <div class="toast-region" aria-live="polite">
        {toast && <p class="toast">{toast}</p>}
      </div>
    </>
  );
}

function App() {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    fetchCategories().then(setCategories, () => setCategories([]));
  }, []);

  return (
    <Categories.Provider value={categories}>
    <LocationProvider>
      <div class="shell">
        <Router>
          <Route path="/" component={FeedPage} />
          <Route path="/k/:slug" component={FeedPage} />
          <Route path="/c/:id" component={FeedPage} />
          <Route path="/lagret" component={Saved} />
          <Route path="/mer" component={MorePage} />
          <Route default component={FeedPage} />
        </Router>
        <Notices />
        <PwaNotices />
        <TabBar />
      </div>
    </LocationProvider>
    </Categories.Provider>
  );
}

render(<App />, document.getElementById('app')!);
