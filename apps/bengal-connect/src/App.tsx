import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { Toaster } from '@/components/ui/sonner';
import Navbar from '@/components/Navbar';
import HomePage from '@/pages/HomePage';
import EventsPage from '@/pages/EventsPage';
import EventDetailPage from '@/pages/EventDetailPage';
import MediaPage from '@/pages/MediaPage';
import AnnouncementsPage from '@/pages/AnnouncementsPage';
import AdminPage from '@/pages/AdminPage';
import TelemetryPage from '@/pages/TelemetryPage';
import RegisterPage from '@/pages/RegisterPage';
import ProfilePage from '@/pages/ProfilePage';
import StoriesPage from '@/pages/StoriesPage';
import SubmitStoryPage from '@/pages/SubmitStoryPage';
import MemberDirectoryPage from '@/pages/MemberDirectoryPage';
import FormPage from '@/pages/FormPage';
import MySubmissionsPage from '@/pages/MySubmissionsPage';
import CustomPageView from '@/pages/CustomPageView';
import PageBackground from '@/components/PageBackground';
import BirthdayOverlay from '@/components/BirthdayOverlay';
import { getBirthdayData, getMyProfile, verifyAndApproveMember } from 'zite-endpoints-sdk';

type GateState = 'idle' | 'checking' | 'needs-registration' | 'rejected';

/** Birthday overlay — shown once per session for logged-in celebrants */
function BirthdayGate() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const [overlayData, setOverlayData] = useState<{
    name: string; animStyle: string; colorScheme: string;
  } | null>(null);
  const hasChecked = useRef(false);
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (isLoading || !user) return;
    if (isAdminRoute) return;
    if (hasChecked.current) return;
    hasChecked.current = true;

    const localNow = new Date();
    const todayMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const todayDD = String(localNow.getDate()).padStart(2, '0');
    const todayDate = `${todayMM}-${todayDD}`;

    Promise.all([getBirthdayData({ todayDate }), getMyProfile({})])
      .then(([bday, profile]) => {
        if (!bday.enabled) return;
        if (!profile.dateOfBirth || profile.status !== 'Approved') return;
        const parts = profile.dateOfBirth.split('T')[0].split('-');
        if (parts[1] === todayMM && parts[2]?.slice(0, 2) === todayDD) {
          const firstName = user.firstName?.trim() || user.email.split('@')[0];
          setOverlayData({ name: firstName, animStyle: bday.style, colorScheme: bday.colorScheme });
        }
      })
      .catch(() => {});
  }, [user, isLoading, isAdminRoute]);

  if (!overlayData) return null;
  return (
    <BirthdayOverlay
      name={overlayData.name}
      animStyle={overlayData.animStyle}
      colorScheme={overlayData.colorScheme}
      onDismiss={() => setOverlayData(null)}
    />
  );
}

function AppContent() {
  const { user, isLoading, logout } = useAuth();
  const location = useLocation();
  const hasVerified = useRef(false);
  const [gateState, setGateState] = useState<GateState>('idle');

  const isApproved = user?.role === 'Member' || user?.role === 'Admin';
  const isOnRegisterPage = location.pathname === '/register';

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      // Logged out — reset
      hasVerified.current = false;
      setGateState('idle');
      return;
    }

    if (isApproved) {
      // Fully approved user — clear any gate state
      setGateState('idle');
      return;
    }

    // Unapproved user — verify once
    if (hasVerified.current) return;
    hasVerified.current = true;
    setGateState('checking');

    verifyAndApproveMember({})
      .then(result => {
        if (result.approved) {
          // Just got approved (e.g. pre-registered user clicked magic link)
          window.location.reload();
        } else if (result.message?.toLowerCase().includes('reject')) {
          setGateState('rejected');
        } else {
          // No completed registration found → send to /register
          setGateState('needs-registration');
        }
      })
      .catch(() => setGateState('needs-registration'));
  }, [user, isLoading, isApproved]);

  // ── Checking spinner ──────────────────────────────────────────────────────
  if (gateState === 'checking') {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Verifying your registration…</p>
        </div>
      </div>
    );
  }

  // ── Rejected screen ───────────────────────────────────────────────────────
  if (gateState === 'rejected') {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background px-4">
        <div className="max-w-md w-full text-center space-y-5">
          <img
            src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png"
            alt="BBB" className="w-20 h-20 rounded-full object-cover mx-auto"
          />
          <div>
            <h1 className="text-xl font-bold text-foreground">Application Rejected</h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Your membership application was rejected. Please contact the admin for more information.
            </p>
          </div>
          <button
            onClick={() => logout()}
            className="inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-medium px-5 py-2.5 hover:bg-primary/90 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // ── Route rendering ───────────────────────────────────────────────────────

  // Approved user on /register → redirect to profile (registration no longer needed)
  if (isApproved && isOnRegisterPage) {
    return (
      <div className="min-h-screen text-foreground flex flex-col" style={{ backgroundColor: 'transparent' }}>
        <Navigate to="/profile" replace />
      </div>
    );
  }

  // Unapproved logged-in user → only /register is accessible
  if (gateState === 'needs-registration') {
    return (
      <>
        <PageBackground />
        <div className="min-h-screen text-foreground flex flex-col" style={{ backgroundColor: 'transparent' }}>
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/register" element={<RegisterPage />} />
              <Route path="*" element={<Navigate to="/register" replace />} />
            </Routes>
          </main>
          <Toaster />
        </div>
      </>
    );
  }

  // ── Full app (public + approved members) ─────────────────────────────────
  return (
    <>
      <BirthdayGate />
      <PageBackground />
      <div className="min-h-screen text-foreground flex flex-col" style={{ backgroundColor: 'transparent' }}>
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />
            <Route path="/media" element={<MediaPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/telemetry" element={<TelemetryPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/stories" element={<StoriesPage />} />
            <Route path="/stories/submit" element={<SubmitStoryPage />} />
            <Route path="/members" element={<MemberDirectoryPage />} />
            <Route path="/forms/:formId" element={<FormPage />} />
            <Route path="/my-submissions" element={<MySubmissionsPage />} />
            <Route path="/pages/:slug" element={<CustomPageView />} />
          </Routes>
        </main>
        <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} BBB Community · Built with ❤️ for the culture</p>
          <div className="flex sm:flex-row justify-center items-center">
            <Link to="https://www.instagram.com/bongo_buddies_in_bengaluru?igsh=MXF2YnhrdjNxMng0Mg==" className="font-bold flex items-center gap-1">
              <img
                src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/L1Cintj6XoWXUdPRpLwApvr67Kl01JHG_instagram-circle-logo-icon-ig-app-transparent-background-premium-social-media-design-for-digital-download-free-png.webp"
                alt="Instagram"
                className="w-16 h-16 object-contain"
              />
            </Link>
          </div>
        </footer>
        <Toaster />
      </div>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
