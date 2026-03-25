import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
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
import PageBackground from '@/components/PageBackground';

/**
 * Global registration gate — runs on every route change.
 *
 * If a user is authenticated (signed in via Zite auth) but does NOT yet have
 * a Member or Admin role, they are immediately redirected to /register so they
 * must complete the BBB registration form (with phone + hometown) before they
 * can access any part of the app.
 *
 * This closes the bypass where someone signs up directly through the Zite auth
 * login page (providing only email + name) and gets a magic link without ever
 * filling our registration form.
 */
function RegistrationGate() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Wait until auth state is resolved
    if (isLoading) return;

    // Non-authenticated visitors can browse freely (public pages)
    if (!user) return;

    // The /register page (and /register?action=verify) is always accessible
    // so users can actually complete the form — never gate this path
    if (location.pathname.startsWith('/register')) return;

    // ── Gate: authenticated but incomplete registration ───────────────────
    // user.role is only assigned ('Member' or 'Admin') AFTER the user has
    // completed the BBB registration form AND had their email verified.
    // Anyone who signed up via Zite auth directly will have no role here.
    if (!user.role || (user.role !== 'Member' && user.role !== 'Admin')) {
      navigate('/register', { replace: true });
    }
  }, [user, isLoading, location.pathname, navigate]);

  return null;
}

/** All app content — must be inside BrowserRouter to use router hooks */
function AppContent() {
  return (
    <>
      <RegistrationGate />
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
