import { lazy as reactLazy, useState } from 'react';
import { Navigate, matchRoutes } from 'react-router-dom';
import AppLayout from './AppLayout';
import ProtectedRoute from './components/auth/ProtectedRoute';
import MobileHomeGate from './components/layout/MobileHomeGate';
import { opensPhoneApp } from './utils/phoneApp';
import RequireAccount from './pages/daily/RequireAccount';

// A lazy page that main.jsx can download before the first render (see preloadPage).
// Once its code is here, the page renders at once, without the loading spinner
// that would push the footer up and down again.
const lazy = (load) => {
  let loaded = null;
  const get = () => load().then((m) => { loaded = m.default; return m; });
  const Later = reactLazy(get);
  function Page(props) {
    const [View] = useState(() => loaded || Later); // fixed per visit, so a page never remounts
    return <View {...props} />;
  }
  Page.preload = get;
  return Page;
};

// Lazy load all pages to improve mobile load speed significantly
const Home = lazy(() => import('./pages/Home'));
const CategoryListing = lazy(() => import('./pages/CategoryListing'));
const ContactUs = lazy(() => import('./pages/ContactUs'));
const Subscription = lazy(() => import('./pages/Subscription'));
const Cart = lazy(() => import('./pages/Cart'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const MyAccount = lazy(() => import('./pages/MyAccount'));
const RefundPolicy = lazy(() => import('./pages/RefundPolicy'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const Terms = lazy(() => import('./pages/Terms'));

// Admin Pages
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const CorporateMilkDelivery = lazy(() => import('./pages/CorporateMilkDelivery'));
const MilkDeliveryTaloja = lazy(() => import('./pages/seo/MilkDeliveryTaloja'));
const MilkDeliveryKamothe = lazy(() => import('./pages/seo/MilkDeliveryKamothe'));
const OfficeMilkSupplierNaviMumbai = lazy(() =>
  import('./pages/seo/AiAndB2BGuides').then((m) => ({ default: m.OfficeMilkSupplierNaviMumbai }))
);
const BulkMilkHotelsCafesNaviMumbai = lazy(() =>
  import('./pages/seo/AiAndB2BGuides').then((m) => ({ default: m.BulkMilkHotelsCafesNaviMumbai }))
);
const A2VsRegularCowMilk = lazy(() =>
  import('./pages/seo/AiAndB2BGuides').then((m) => ({ default: m.A2VsRegularCowMilk }))
);
const FarmMilkVsPacketMilk = lazy(() =>
  import('./pages/seo/AiAndB2BGuides').then((m) => ({ default: m.FarmMilkVsPacketMilk }))
);
const MilkDeliveryTimingsGuide = lazy(() =>
  import('./pages/seo/AiAndB2BGuides').then((m) => ({ default: m.MilkDeliveryTimingsGuide }))
);
const BuffaloGheeGuide = lazy(() =>
  import('./pages/seo/AiAndB2BGuides').then((m) => ({ default: m.BuffaloGheeGuide }))
);
const Overview = lazy(() => import('./pages/admin/Overview'));
const Orders = lazy(() => import('./pages/admin/Orders'));
const Customers = lazy(() => import('./pages/admin/Customers'));
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'));
const AdminSubscriptions = lazy(() => import('./pages/admin/AdminSubscriptions'));
const PaymentsAndWallets = lazy(() => import('./pages/admin/PaymentsAndWallets'));
const Deliveries = lazy(() => import('./pages/admin/Deliveries'));
const Revenue = lazy(() => import('./pages/admin/Revenue'));
const DailyCheck = lazy(() => import('./pages/admin/DailyCheck'));
const Notifications = lazy(() => import('./pages/admin/Notifications'));
const Settings = lazy(() => import('./pages/admin/Settings'));
const DeliveryBoys = lazy(() => import('./pages/admin/DeliveryBoys'));
const AdminWithdrawals = lazy(() => import('./pages/admin/AdminWithdrawals'));
const POS = lazy(() => import('./pages/admin/POS'));
const CustomerKhataDetail = lazy(() => import('./pages/admin/pos/CustomerKhataDetail'));
const Purchases = lazy(() => import('./pages/admin/Purchases'));
const Expenses = lazy(() => import('./pages/admin/Expenses'));
const Financiers = lazy(() => import('./pages/admin/Financiers'));
const ProfitAnalytics = lazy(() => import('./pages/admin/ProfitAnalytics'));
const Procurement = lazy(() => import('./pages/admin/Procurement'));
const Wastage = lazy(() => import('./pages/admin/Wastage'));
const Reports = lazy(() => import('./pages/admin/Reports'));
const SEOGenerator = lazy(() => import('./pages/admin/SEOGenerator'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));
const TodayOrderList = lazy(() => import('./pages/admin/TodayOrderList'));
const FreeSamples = lazy(() => import('./pages/admin/FreeSamples'));
const RecycleBin = lazy(() => import('./pages/admin/RecycleBin'));

// Chatbot Pages
const AIChatDashboard = lazy(() => import('./pages/chatbot/AIChatDashboard'));
const ChatbotLogin = lazy(() => import('./pages/chatbot/ChatbotLogin'));

// SEO & Content Pages
const AboutUs = lazy(() => import('./pages/seo/AboutUs'));
const OurFarm = lazy(() => import('./pages/seo/OurFarm'));
const OurProcess = lazy(() => import('./pages/seo/OurProcess'));
const QualityAssurance = lazy(() => import('./pages/seo/QualityAssurance'));
const ProductPage = lazy(() => import('./pages/seo/ProductPage'));
const GlassBottleDelivery = lazy(() => import('./pages/seo/GlassBottleDelivery'));

// Blog Pages
const BlogIndex = lazy(() => import('./pages/blog/BlogIndex'));
const BlogPost = lazy(() => import('./pages/blog/BlogPost'));

// System Pages
const OfflineFallback = lazy(() => import('./pages/OfflineFallback'));
const NotFound = lazy(() => import('./pages/NotFound'));

// Location Landing Pages
const MilkDeliveryPanvel = lazy(() => import('./pages/seo/MilkDeliveryPanvel'));
const MilkDeliveryNewPanvel = lazy(() => import('./pages/seo/MilkDeliveryNewPanvel'));
const MilkDeliveryKaranjade = lazy(() => import('./pages/seo/MilkDeliveryKaranjade'));
const OrganicMilkKharghar = lazy(() => import('./pages/seo/OrganicMilkKharghar'));
const FreshCowMilkBelapur = lazy(() => import('./pages/seo/FreshCowMilkBelapur'));
const FarmFreshMilkNerul = lazy(() => import('./pages/seo/FarmFreshMilkNerul'));
const MilkDeliveryNaviMumbai = lazy(() => import('./pages/seo/MilkDeliveryNaviMumbai'));

// Milquu app — the mobile ordering experience, its own shell and design system
const DailyApp = lazy(() => import('./pages/daily/DailyApp'));
const AppWelcome = lazy(() => import('./pages/daily/screens/Welcome'));
const AppSample = lazy(() => import('./pages/daily/screens/Sample'));
const AppAddress = lazy(() => import('./pages/daily/screens/Address'));
const AppPlanMilk = lazy(() => import('./pages/daily/screens/PlanMilk'));
const AppPlanRhythm = lazy(() => import('./pages/daily/screens/PlanRhythm'));
const AppPlanReview = lazy(() => import('./pages/daily/screens/PlanReview'));
const AppDone = lazy(() => import('./pages/daily/screens/Done'));
const AppHome = lazy(() => import('./pages/daily/screens/Home'));
const AppShop = lazy(() => import('./pages/daily/screens/Shop'));
const AppProduct = lazy(() => import('./pages/daily/screens/Product'));
const AppCart = lazy(() => import('./pages/daily/screens/Cart'));
const AppCheckout = lazy(() => import('./pages/daily/screens/Checkout'));
const AppTrack = lazy(() => import('./pages/daily/screens/Track'));
const AppPlan = lazy(() => import('./pages/daily/screens/Plan'));
const AppPause = lazy(() => import('./pages/daily/screens/Pause'));
const AppCancelPlan = lazy(() => import('./pages/daily/screens/CancelPlan'));
const AppWallet = lazy(() => import('./pages/daily/screens/Wallet'));
const AppAccount = lazy(() => import('./pages/daily/screens/Account'));
const AppHelpRefunds = lazy(() => import('./pages/daily/screens/HelpRefunds'));
const AppLogin = lazy(() => import('./pages/daily/screens/Login'));
const AppRegister = lazy(() => import('./pages/daily/screens/Register'));

// Delivery Pages
const DeliveryLayout = lazy(() => import('./pages/delivery/DeliveryLayout'));
const DeliveryDashboard = lazy(() => import('./pages/delivery/DeliveryDashboard'));
const DeliveryLogin = lazy(() => import('./pages/delivery/DeliveryLogin'));

export const routes = [
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <MobileHomeGate to="/app"><Home /></MobileHomeGate> },
      { path: "products", element: <MobileHomeGate to="/app/shop"><CategoryListing /></MobileHomeGate> },
      { path: "contact", element: <MobileHomeGate to="/app/help"><ContactUs /></MobileHomeGate> },
      { path: "subscribe", element: <MobileHomeGate to="/app/plan"><Subscription /></MobileHomeGate> },
      { path: "cart", element: <MobileHomeGate to="/app/cart"><Cart /></MobileHomeGate> },
      { path: "refund-policy", element: <MobileHomeGate to="/app/help?tab=refunds"><RefundPolicy /></MobileHomeGate> },
      // Open on phones too: Google and Razorpay check these addresses.
      { path: "privacy-policy", element: <PrivacyPolicy /> },
      { path: "terms", element: <Terms /> },
      { path: "free-sample", element: <Navigate to="/" replace /> },
      
      { path: "login", element: <MobileHomeGate to="/app/login"><Login /></MobileHomeGate> },
      { path: "register", element: <MobileHomeGate to="/app/join"><Register /></MobileHomeGate> },
      { path: "account", element: <MobileHomeGate to="/app/account"><MyAccount /></MobileHomeGate> },
      
      { path: "about-us", element: <AboutUs /> },
      { path: "our-farm", element: <OurFarm /> },
      { path: "our-process", element: <OurProcess /> },
      { path: "quality-assurance", element: <QualityAssurance /> },
      
      { path: "blog", element: <BlogIndex /> },
      { path: "blog/:slug", element: <BlogPost /> },
      { path: "product/:slug", element: <ProductPage /> },
      { path: "glass-bottle-milk-delivery", element: <GlassBottleDelivery /> },
      { path: "corporate-milk-delivery-navi-mumbai", element: <CorporateMilkDelivery /> },
      { path: "office-tea-coffee-milk-supplier-navi-mumbai", element: <OfficeMilkSupplierNaviMumbai /> },
      { path: "bulk-milk-delivery-hotels-cafes-navi-mumbai", element: <BulkMilkHotelsCafesNaviMumbai /> },
      { path: "a2-cow-milk-vs-regular-cow-milk-navi-mumbai", element: <A2VsRegularCowMilk /> },
      { path: "raw-farm-milk-vs-packet-milk", element: <FarmMilkVsPacketMilk /> },
      { path: "milk-delivery-timings-and-subscription-guide", element: <MilkDeliveryTimingsGuide /> },
      { path: "buffalo-ghee", element: <BuffaloGheeGuide /> },
      
      { path: "offline", element: <OfflineFallback /> },
      
      { path: "milk-delivery-panvel", element: <MilkDeliveryPanvel /> },
      { path: "milk-delivery-new-panvel", element: <MilkDeliveryNewPanvel /> },
      { path: "milk-delivery-karanjade", element: <MilkDeliveryKaranjade /> },
      { path: "organic-milk-kharghar", element: <OrganicMilkKharghar /> },
      { path: "fresh-cow-milk-belapur", element: <FreshCowMilkBelapur /> },
      { path: "farm-fresh-milk-nerul", element: <FarmFreshMilkNerul /> },
      { path: "milk-delivery-taloja", element: <MilkDeliveryTaloja /> },
      { path: "milk-delivery-kamothe", element: <MilkDeliveryKamothe /> },
      { path: "milk-delivery-navi-mumbai", element: <MilkDeliveryNaviMumbai /> },
      
      {
        path: "app",
        element: <DailyApp />,
        children: [
          { index: true, element: <AppHome /> },
          { path: "shop", element: <AppShop /> },
          { path: "product/:key", element: <AppProduct /> },
          { path: "cart", element: <AppCart /> },
          { path: "start", element: <AppWelcome /> },
          { path: "start/sample", element: <AppSample /> },
          { path: "start/milk", element: <AppPlanMilk /> },
          { path: "start/rhythm", element: <AppPlanRhythm /> },
          { path: "login", element: <AppLogin /> },
          { path: "join", element: <AppRegister /> },

          // Account & checkout actions
          { path: "checkout", element: <RequireAccount><AppCheckout /></RequireAccount> },
          { path: "track", element: <RequireAccount><AppTrack /></RequireAccount> },
          { path: "plan", element: <AppPlan /> },
          { path: "plan/pause", element: <RequireAccount><AppPause /></RequireAccount> },
          { path: "plan/cancel", element: <RequireAccount><AppCancelPlan /></RequireAccount> },
          { path: "wallet", element: <AppWallet /> },
          { path: "account", element: <AppAccount /> },
          { path: "help", element: <AppHelpRefunds /> },
          { path: "refunds", element: <Navigate to="/app/help?tab=refunds" replace /> },
          { path: "support", element: <Navigate to="/app/help" replace /> },
          { path: "start/address", element: <RequireAccount><AppAddress /></RequireAccount> },
          { path: "start/review", element: <RequireAccount><AppPlanReview /></RequireAccount> },
          { path: "start/done", element: <RequireAccount><AppDone /></RequireAccount> },

          { path: "*", element: <Navigate to="/app" replace /> }
        ]
      },

      { path: "admin/login", element: <AdminLogin /> },
      {
        path: "admin",
        element: <ProtectedRoute allowedRole="admin"><AdminLayout /></ProtectedRoute>,
        children: [
          { index: true, element: <Overview /> },
          { path: "dashboard", element: <Overview /> },
          // Merged into the dashboard — old links still land somewhere sensible
          { path: "business-overview", element: <Navigate to="/admin" replace /> },
          { path: "orders", element: <Orders /> },
          { path: "customers", element: <Customers /> },
          { path: "products", element: <AdminProducts /> },
          { path: "subscriptions", element: <AdminSubscriptions /> },
          { path: "payments", element: <PaymentsAndWallets /> },
          { path: "deliveries", element: <Deliveries /> },
          { path: "delivery-boys", element: <DeliveryBoys /> },
          { path: "refunds", element: <AdminWithdrawals /> },
          { path: "revenue", element: <Revenue /> },
          { path: "daily-check", element: <DailyCheck /> },
          { path: "inventory", element: <Navigate to="/admin/daily-check" replace /> },
          { path: "pos", element: <POS /> },
          { path: "pos/customer/:id", element: <CustomerKhataDetail /> },
          { path: "purchases", element: <Purchases /> },
          { path: "expenses", element: <Expenses /> },
          { path: "financiers", element: <Financiers /> },
          { path: "profit", element: <ProfitAnalytics /> },
          { path: "procurement", element: <Procurement /> },
          { path: "wastage", element: <Wastage /> },
          { path: "reports", element: <Reports /> },
          { path: "free-samples", element: <FreeSamples /> },
          { path: "seo-tools", element: <SEOGenerator /> },
          { path: "today-orders", element: <TodayOrderList /> },
          { path: "recycle-bin", element: <RecycleBin /> },
          { path: "notifications", element: <Notifications /> },
          { path: "settings", element: <Settings /> },
          { path: "*", element: <Navigate to="/admin" replace /> }
        ]
      },

      { path: "delivery/login", element: <DeliveryLogin /> },
      {
        path: "delivery",
        element: <ProtectedRoute allowedRole="delivery"><DeliveryLayout /></ProtectedRoute>,
        children: [
          { index: true, element: <DeliveryDashboard /> },
          { path: "map", element: (
            <div className="flex flex-col items-center justify-center p-12 text-center min-h-[60vh]">
              <div className="w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mb-4 text-4xl">🗺️</div>
              <h2 className="text-xl font-bold text-gray-700 mb-2">Live Map View</h2>
              <p className="text-gray-500 text-sm max-w-xs">Real-time delivery tracking will appear here. Your deliveries are managed from the Dashboard tab.</p>
            </div>
          ) }
        ]
      },

      { path: "chatbot/login", element: <ChatbotLogin /> },
      {
        path: "chatbot",
        element: <ProtectedRoute allowedRole="chatbot"><AIChatDashboard /></ProtectedRoute>
      },

      { path: "*", element: <NotFound /> }
    ]
  }
];

/**
 * Download the code of the page being opened. The static HTML already shows that
 * page, so waiting for its code avoids replacing it with a loading spinner.
 */
export const preloadPage = (matches) => {
  const loads = [];
  const visit = (el) => {
    if (!el?.type) return;
    // Phones go straight to the app, so they need its code and not this page's.
    if (el.type === MobileHomeGate && opensPhoneApp()) {
      matchRoutes(routes, el.props.to || '/app')?.forEach((m) => visit(m.route.element));
      return;
    }
    if (el.type.preload) loads.push(el.type.preload());
    [].concat(el.props?.children ?? []).forEach(visit);
  };
  (matches || []).forEach((m) => visit(m.route.element));
  return Promise.all(loads);
};
