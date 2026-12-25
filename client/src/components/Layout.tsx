import { useRef } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, useNavigation } from 'react-router';
import { DEMO } from '../lib/api';
import { useUser } from '../lib/session';
import { useToast } from '../lib/toast';
import DemoBar from './DemoBar';
import { BottomNav, Header } from './Header';
import QuickSearch from './QuickSearch';

export default function Layout() {
  const toast = useToast();
  const { state } = useNavigation();
  const search = useRef<HTMLDialogElement>(null);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {state === 'loading' && <div className="page-progress" />}
      {DEMO && <DemoBar />}
      <Header onSearch={() => search.current?.showModal()} />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <BottomNav />
      <QuickSearch dialog={search} />
      <div className="toast-area" role="status">
        {toast && <p className={`toast toast-${toast.tone}`}>{toast.message}</p>}
      </div>
      <ScrollRestoration />
    </>
  );
}

export function SignedIn() {
  const user = useUser();
  const { pathname } = useLocation();
  if (user === undefined) return null;
  return user ? <Outlet /> : <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
}

/** Shown when a page breaks, or its code can't be loaded because a new version was published. */
export function CrashPage() {
  return (
    <main className="page empty">
      <h1>This page fell off the shelf</h1>
      <p>Something broke while showing it. Loading it again usually helps.</p>
      <button type="button" className="button" onClick={() => window.location.reload()}>
        Load again
      </button>
    </main>
  );
}
