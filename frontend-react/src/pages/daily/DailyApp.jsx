import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import SEOHead from '../../components/seo/SEOHead';
import { getAppPageTitle } from '../../data/app-page-titles';
import { DailyProvider } from './DailyProvider';
import { useDaily } from './DailyContext';
import { Toast } from './ui';
import InstallPwaPrompt from '../../components/layout/InstallPwaPrompt';
import LaunchNotice from '../../components/layout/LaunchNotice';
import LaunchWelcomeModal from '../../components/home/LaunchWelcomeModal';
import { useBeforeOpening } from '../../utils/launch';
import './daily.css';

/** The toast lives outside the routed screen so it survives navigation. */
function Shell() {
  const { toast, loading } = useDaily();
  const beforeOpening = useBeforeOpening();
  return (
    <div className="mq-shell">
      {beforeOpening && <LaunchNotice />}
      {loading ? (
        <Loading />
      ) : (
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      )}
      <Toast message={toast} />
      <InstallPwaPrompt />
    </div>
  );
}

function Loading() {
  return (
    <div className="mq-screen" style={{ alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <span className="mq-num" style={{ fontSize: 22 }}>Milquu</span>
      <span className="mq-sub">Loading your account…</span>
    </div>
  );
}

/**
 * The app is what a phone visitor gets, signed in or not.
 *
 * Browsing — the welcome screen, the free sample, the shop, a product — needs
 * no account. Anything that touches a real account does: saving an address,
 * confirming a plan, the wallet, orders. Those screens wrap themselves in
 * <RequireAccount> rather than the whole app being walled off, so a first-time
 * visitor can see what they are signing up for.
 */
export default function DailyApp() {
  const { pathname } = useLocation();
  return (
    <div className="mq-app">
      <SEOHead title={getAppPageTitle(pathname)} description="Order milk and dairy, and manage your MilQuuFresh plan." robots="noindex, follow" />
      <LaunchWelcomeModal />
      <DailyProvider>
        <Shell />
      </DailyProvider>
    </div>
  );
}
