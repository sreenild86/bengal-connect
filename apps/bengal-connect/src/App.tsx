import { useEffect, useState } from 'react';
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
import BirthdayOverlay from '@/components/BirthdayOverlay';
import { getBirthdayData, getMyProfile } from 'zite-endpoints-sdk';

function RegistrationGate() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!user) return;
    if (location.pathname.startsWith('/register')) return;
    if (!user.role || (user.role !== 'Member' && user.role !== 'Admin')) {
      navigate('/register', { replace: true });
    }
  }, [user, isLoading, location.pathname, navigate]);

  return null;
}

/** Birthday overlay — shown once per day per user for logged-in celebrants on non-admin routes */
function BirthdayGate() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const [overlayData, setOverlayData] = useState<{
    name: string; animStyle: string; colorScheme: string;
  } | null>(null);
  const [checked, setChecked] = useState(false);

  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (isLoading || !user || isAdminRoute || checked) return;
    if (user.role !== 'Member' && user.role !== 'Admin') return;

    // Only show once per day per user (stored in sessionStorage)
    const today = new Date().toDateString();
    const sessionKey = `bday_shown_${user.id}_${today}`;
    if (sessionStorage.getItem(sessionKey)) { setChecked(true); return; }

    const localNow = new Date();
    const localMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const localDD = String(localNow.getDate()).padStart(2, '0');
    const todayDate = `${localMM}-${localDD}`;

    Promise.all([getBirthdayData({ todayDate }), getMyProfile({})])
      .then(([bday, profile]) => {
        if (!bday.enabled) return;
        if (!profile.dateOfBirth) return;

        // Compare using local date strings to avoid UTC timezone issues
        // dateOfBirth is stored as "YYYY-MM-DD"
        const parts = profile.dateOfBirth.split('-');
        const dobMM = parts[1]; // "MM"
        const dobDD = parts[2]?.slice(0, 2); // "DD"

        const now = new Date();
        const todayMM = String(now.getMonth() + 1).padStart(2, '0');
        const todayDD = String(now.getDate()).padStart(2, '0');

        const isBirthday = dobMM === todayMM && dobDD === todayDD;

        if (isBirthday) {
          const firstName =
            (user.firstName?.trim() || '') ||
            ([user.firstName, user.lastName].filter(Boolean).join(' ').split(' ')[0]) ||
            user.email.split('@')[0];
          setOverlayData({ name: firstName, animStyle: bday.style, colorScheme: bday.colorScheme });
          // Mark as shown so it doesn't appear again today
          sessionStorage.setItem(sessionKey, '1');
        }
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, [user, isLoading, isAdminRoute, checked]);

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
