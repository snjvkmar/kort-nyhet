import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { LocationProvider, Route, Router, useLocation } from 'preact-iso';
import '../shared/theme.css';
import './admin.css';
import './admin-table.css';
import './editor.css';
import type { Category } from '../shared/schema';
import { strings } from '../shared/strings';
import { ApiError, api, errorMessage } from './api';
import { Layout } from './components/Layout';
import { CardEditorPage } from './pages/CardEditorPage';
import { CardsPage } from './pages/CardsPage';
import { Placeholder } from './pages/Placeholder';
import { SessionContext, type Me, type Session } from './session';
import { Toasts } from './toast';

const t = strings.admin;

function Redirect({ to }: { to: string }) {
  const { route } = useLocation();
  useEffect(() => route(to, true), [to]);
  return null;
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<Me>('/me', { quiet: true }), api<{ items: Category[] }>('/categories', { quiet: true })])
      .then(([me, cats]) => setSession({ me, categories: cats.items }))
      .catch((e) => setError(errorMessage(e instanceof ApiError ? e.code : 'unknown')));
  }, []);

  if (error) return <p class="boot">{error}</p>;
  if (!session) return <p class="boot">{t.loading}</p>;

  return (
    <SessionContext.Provider value={session}>
      <LocationProvider scope="/admin">
        <Layout>
          <Router>
            <Route path="/admin/kort" component={CardsPage} />
            <Route path="/admin/kort/ny" component={CardEditorPage} />
            <Route path="/admin/kort/:id" component={CardEditorPage} />
            <Route path="/admin/kategorier" component={Placeholder} />
            <Route path="/admin/redaktorer" component={Placeholder} />
            <Route path="/admin/aktivitet" component={Placeholder} />
            <Route default component={() => <Redirect to="/admin/kort" />} />
          </Router>
        </Layout>
      </LocationProvider>
      <Toasts />
    </SessionContext.Provider>
  );
}

render(<App />, document.getElementById('app')!);
