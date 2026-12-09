import { createContext, render } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import { LocationProvider, Route, Router, useLocation, useRoute } from 'preact-iso';
import '../shared/theme.css';
import './reader.css';
import './card.css';
import { strings } from '../shared/strings';
import { fetchCategories, type Category } from './api';
import { CategorySlider } from './components/CategorySlider';
import { Feed } from './components/Feed';
import { TabBar } from './components/TabBar';

const Categories = createContext<Category[]>([]);

function FeedPage() {
  const categories = useContext(Categories);
  const { params } = useRoute();
  const { route } = useLocation();
  const active = params.slug as string | undefined;
  const [refreshKey, setRefreshKey] = useState(0);

  const select = (slug: string | undefined) => {
    if (slug === active) setRefreshKey((k) => k + 1);
    else route(slug ? `/k/${slug}` : '/');
  };

  return (
    <>
      <header class="topbar">
        <div class="topbar-brand">
          <span class="wordmark">{strings.appName}</span>
        </div>
        <CategorySlider categories={categories} active={active} onSelect={select} />
      </header>
      <main class="feed-wrap">
        <Feed category={active} categories={categories} refreshKey={refreshKey} />
      </main>
    </>
  );
}

// Filled in by prompt 5.
function Placeholder() {
  return (
    <main class="page">
      <span class="wordmark">{strings.appName}</span>
      <p>{strings.comingSoon}</p>
    </main>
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
          <Route path="/lagret" component={Placeholder} />
          <Route path="/mer" component={Placeholder} />
          <Route default component={FeedPage} />
        </Router>
        <TabBar />
      </div>
    </LocationProvider>
    </Categories.Provider>
  );
}

render(<App />, document.getElementById('app')!);
