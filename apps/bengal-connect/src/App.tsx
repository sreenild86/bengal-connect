import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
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
import PageBackground from '@/components/PageBackground';
import BirthdayOverlay from '@/components/BirthdayOverlay';
import { getBirthdayData, getMyProfile, verifyAndApproveMember } from 'zite-endpoints-sdk';

/**
 * RegistrationGate — runs once per login session for users with no role.
 * 1. First tries auto-verification (covers the "register before sign-in" flow).
 * 2. If no valid registration found, shows a blocking "not registered" screen.
 */
function RegistrationGate() {
  const { user, isLoading, logout } = useAuth();
  const hasVerified = useRef(false);
  const [status, setStatus] = useState<'idle' | 'checking' | 'blocked'>('idle');

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      hasVerified.current = false;
      setStatus('idle');
      return;
    }

    // Already a member/admin — nothing to do
    if (user.role === 'Member' || user.role === 'Admin') return;

    if (hasVerified.current) return;
    hasVerified.current = true;

    setStatus('checking');

    verifyAndApproveMember({})
      .then(result => {
        if (result.approved) {
          window.location.href = '/profile';
        } else {
          setStatus('blocked');
        }
      })
      .catch(() => setStatus('blocked'));
  }, [user, isLoading]);

  if (status === 'checking') {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Verifying your registration…</p>
        </div>
      </div>
    );
  }

  if (status === 'blocked') {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background px-4">
        <div className="max-w-md w-full text-center space-y-5">
          <img
            src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png"
            alt="BBB"
            className="w-20 h-20 rounded-full object-cover mx-auto"
          />
          <div>
            <h1 className="text-xl font-bold text-foreground">Registration Required</h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Your Google account (<span className="font-medium text-foreground">{user?.email}</span>) is not linked to a BBB member registration.
              <br /><br />
              Please fill the <strong>BBB Registration form</strong> first. Once your application is reviewed and approved, you'll be able to sign in.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href="/register"
              className="inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-medium px-5 py-2.5 hover:bg-primary/90 transition-colors"
              onClick={() => logout({ returnTo: '/register' })}
            >
              Go to Registration Form
            </a>
            <button
              onClick={() => logout()}
              className="inline-flex items-center justify-center rounded-md border border-border bg-card text-foreground text-sm font-medium px-5 py-2.5 hover:bg-muted transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

/** Birthday overlay — shown once per session for logged-in celebrants on any non-admin route */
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

        const datePart = profile.dateOfBirth.split('T')[0];
        const parts = datePart.split('-');
        const dobMM = parts[1];
        const dobDD = parts[2]?.slice(0, 2);

        if (dobMM === todayMM && dobDD === todayDD) {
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
  return (
    <>
      <RegistrationGate />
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
