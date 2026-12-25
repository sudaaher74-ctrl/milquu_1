import React, { useEffect, useState, Suspense } from 'react';
import { Outlet, useLocation, useNavigate, ScrollRestoration } from 'react-router-dom';
import { eventBus } from './utils/eventBus';
import api from './utils/api';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import FloatingWhatsApp from './components/layout/FloatingWhatsApp';
import FloatingCartIsland from './components/layout/FloatingCartIsland';
import MobileNav from './components/layout/MobileNav';
import InstallPwaPrompt from './components/layout/InstallPwaPrompt';
import BatchSoldOut from './pages/BatchSoldOut';
import { trackPageView } from './utils/analytics';
import SEOHead from './components/seo/SEOHead';

// Loading Fallback Component — minimal, non-blocking spinner so hero never looks stuck behind a heavy card
const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center bg-[#FDFBF7]">
    <div className="w-8 h-8 border-2 border-milquu-blue/20 border-t-milquu-blue rounded-full animate-spin" aria-label="Loading" />
  </div>
);

// Error Boundary for ChunkLoadErrors
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Caught error:", error, errorInfo);
    if (error.name === 'ChunkLoadError' || error.message.includes('Failed to fetch dynamically imported module')) {
      window.location.reload();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 flex-col px-4 text-center">
          <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Something went wrong</h2>
          <p className="text-gray-500 mb-6 max-w-md">We encountered an unexpected error loading this page. Please refresh to try again.</p>
          <button 
            onClick={() => window.location.reload()} 
            className="px-6 py-2 bg-milquu-blue text-white rounded-lg font-medium hover:bg-blue-600 transition-colors"
          >
            Refresh Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAdmin = location.pathname.startsWith('/admin');
  const isDelivery = location.pathname.startsWith('/delivery');
  const isChatbot = location.pathname.startsWith('/chatbot');
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';
  const SEO_BACKPAGES = new Set([
    '/corporate-milk-delivery-navi-mumbai',
    '/office-tea-coffee-milk-supplier-navi-mumbai',
    '/bulk-milk-delivery-hotels-cafes-navi-mumbai',
    '/a2-cow-milk-vs-regular-cow-milk-navi-mumbai',
    '/raw-farm-milk-vs-packet-milk',
    '/milk-delivery-timings-and-subscription-guide',
    '/milk-delivery-taloja',
    '/milk-delivery-kamothe'
  ]);
  const isCorporateSeoPage = SEO_BACKPAGES.has(location.pathname);
  // The Milquu app carries its own shell, tab bar and design system.
  const isDailyApp = location.pathname === '/app' || location.pathname.startsWith('/app/');
  const hideLayout = isAdmin || isDelivery || isChatbot || isDailyApp;
  const isPublicStorefront = !isAdmin && !isDelivery && !isChatbot && !isAuthPage && !isDailyApp && !isCorporateSeoPage;
  // MobileHome (rendered by the Home page) carries its own bottom nav, so the
  // global one would otherwise render on top of it at the same position.
  const isHome = location.pathname === '/';

  // The static copy of each page (scripts/prerender-seo.js) keeps its full text:
  // built with the sold-out screen, every page would be nearly empty.
  const [soldOutMode, setSoldOutMode] = useState(typeof window !== 'undefined');
  const [exploringSite, setExploringSite] = useState(() => {
    try {
      return sessionStorage.getItem('milquu_explore_site') === '1';
    } catch {
      return false;
    }
  });

  const handleExploreSite = () => {
    setExploringSite(true);
    try {
      sessionStorage.setItem('milquu_explore_site', '1');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!isPublicStorefront) return;
    let active = true;
    api
      .get('/api/waitlist/status')
      .then((res) => {
        if (active && typeof res.data?.soldOutMode === 'boolean') {
          setSoldOutMode(res.data.soldOutMode);
        }
      })
      .catch(() => {
        // Keep BatchSoldOut visible if API is waking up
      });
    return () => {
      active = false;
    };
  }, [isPublicStorefront, location.pathname]);

  useEffect(() => {
    const handleUnauthorized = () => {
      if (location.pathname.startsWith('/chatbot')) {
        navigate('/chatbot/login');
      } else if (location.pathname.startsWith('/delivery')) {
        navigate('/delivery/login');
      } else if (location.pathname.startsWith('/admin')) {
        navigate('/admin/login');
      } else if (location.pathname.startsWith('/app')) {
        navigate('/app/login', { state: { from: location.pathname + location.search } });
      } else {
        navigate('/login');
      }
    };

    const unsubscribe = eventBus.on('UNAUTHORIZED', handleUnauthorized);
    return () => unsubscribe();
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    trackPageView(location.pathname + location.search);
  }, [location]);

  if (isPublicStorefront && soldOutMode && !exploringSite) {
    return (
      <div className="font-sans">
        <ScrollRestoration />
        <BatchSoldOut onExploreSite={handleExploreSite} />
      </div>
    );
  }

  return (
    <div className="font-sans">
      <ScrollRestoration />
      {(isAdmin || isDelivery || isChatbot) && <SEOHead title="MilQuuFresh Staff" description="MilQuuFresh staff area." robots="noindex, nofollow" />}
      {!hideLayout && <Navbar />}
      
      <div className={!hideLayout ? "pb-[90px] md:pb-0" : ""}>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </div>

      {!hideLayout && !isHome && <MobileNav />}
      {!hideLayout && <FloatingCartIsland />}
      {!hideLayout && <FloatingWhatsApp />}
      {!hideLayout && <InstallPwaPrompt />}
      {!hideLayout && <Footer />}
    </div>
  );
}
