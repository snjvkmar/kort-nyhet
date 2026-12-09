import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { LocationProvider, Route, Router, useLocation } from 'preact-iso';
import '@kort-nyhet/shared/theme.css';
import './admin.css';
import './admin-table.css';
import './editor.css';
import './manage.css';
import type { Category } from '@kort-nyhet/shared/schema';
import { strings } from '@kort-nyhet/shared/strings';
import { ApiError, api, errorMessage } from './api';
import { Layout } from './components/Layout';
import { CardEditorPage } from './pages/CardEditorPage';
import { CardsPage } from './pages/CardsPage';
import { ActivityPage } from './pages/ActivityPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { EditorsPage } from './pages/EditorsPage';
import { SessionContext, type Me, type Session } from './session';
import { Toasts } from './toast';

const t = strings.admin;

function Redirect({ to }: { to: string }) {
  const { route } = useLocation();
  useEffect(() => route(to, true), [to]);
  return null;
}

function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Me>('/me', { quiet: true }), api<{ items: Category[] }>('/categories', { quiet: true })])
      .then(([m, cats]) => {
        setCategories(cats.items);
        setMe(m);
      })
      .catch((e) => setError(errorMessage(e instanceof ApiError ? e.code : 'unknown')));
  }, []);

  if (error) return <p class="boot">{error}</p>;
  if (!me) return <p class="boot">{t.loading}</p>;
  const session: Session = { me, categories, setCategories };

  return (
    <SessionContext.Provider value={session}>
      <LocationProvider>
        <Layout>
          <Router>
            <Route path="/" component={CardsPage} />
            <Route path="/kort/ny" component={CardEditorPage} />
            <Route path="/kort/:id" component={CardEditorPage} />
            <Route path="/kategorier" component={CategoriesPage} />
            <Route path="/redaktorer" component={EditorsPage} />
            <Route path="/aktivitet" component={ActivityPage} />
            <Route default component={() => <Redirect to="/" />} />
          </Router>
        </Layout>
      </LocationProvider>
      <Toasts />
    </SessionContext.Provider>
  );
}

render(<App />, document.getElementById('app')!);
