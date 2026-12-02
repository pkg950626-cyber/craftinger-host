import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SiteProvider, useSite } from './site.jsx';
import SiteLayout from './layout/SiteLayout.jsx';
import Home from './pages/Home.jsx';
import { GameHosting, VpsHosting, DedicatedServers, Pricing, LocationsPage, FeaturesPage } from './pages/Hosting.jsx';
import { About, Contact, Support, KnowledgeBase, KbArticle, Legal } from './pages/Content.jsx';
import { Login, Register, ForgotPassword, ResetPassword, NotFound, Maintenance } from './pages/Auth.jsx';
import Order from './pages/Order.jsx';
import { GameLibrary, GameDetail } from './pages/Games.jsx';
import { Loading, Btn } from './ui.jsx';

// Owner panel and customer dashboard load on demand to keep the public bundle small.
const Dashboard = React.lazy(() => import('./pages/Dashboard.jsx'));
const AdminApp = React.lazy(() => import('./pages/admin/AdminApp.jsx'));
import AnimatedBackground from './components/AnimatedBackground.jsx';
import './styles.css';
import './premium.css';

function RequireAuth({ children }) {
  const { user, loading } = useSite();
  const location = useLocation();
  if (loading) return <div className="section"><div className="container"><Loading label="Checking your session…" /></div></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  return children;
}

function RequireAdmin({ children }) {
  const { user, loading } = useSite();
  const location = useLocation();
  if (loading) return <div className="section"><div className="container"><Loading label="Checking permissions…" /></div></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!user.admin_access) {
    return (
      <div className="section">
        <div className="container-narrow text-center">
          <h1>Owner access required</h1>
          <p className="muted">Your account does not have owner panel permissions. If you believe this is a mistake, contact the site owner.</p>
          <Btn to="/dashboard" variant="primary">Go to my dashboard</Btn>
        </div>
      </div>
    );
  }
  return children;
}

function App() {
  const { site, loading } = useSite();

  if (loading) {
    return <div className="boot"><Loading label="Loading CRAFTINGER…" /></div>;
  }
  if (site?.maintenance) {
    return <Maintenance message={site.maintenanceMessage} />;
  }

  return (
    <React.Suspense fallback={<div className="boot"><Loading label="Loading CRAFTINGER…" /></div>}>
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/games" element={<GameLibrary />} />
        <Route path="/games/:slug" element={<GameDetail />} />
        <Route path="/game-hosting" element={<GameHosting />} />
        <Route path="/vps-hosting" element={<VpsHosting />} />
        <Route path="/dedicated-servers" element={<DedicatedServers />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/locations" element={<LocationsPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/support" element={<Support />} />
        <Route path="/knowledge-base" element={<KnowledgeBase />} />
        <Route path="/knowledge-base/:slug" element={<KbArticle />} />
        <Route path="/terms" element={<Legal kind="terms" />} />
        <Route path="/privacy" element={<Legal kind="privacy" />} />
        <Route path="/refund-policy" element={<Legal kind="refund" />} />
        <Route path="/order/:slug" element={<Order />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/dashboard/*" element={<RequireAuth><Dashboard /></RequireAuth>} />
      <Route path="/admin/*" element={<RequireAdmin><AdminApp /></RequireAdmin>} />
    </Routes>
    </React.Suspense>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <SiteProvider>
        <AnimatedBackground />
        <App />
      </SiteProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
