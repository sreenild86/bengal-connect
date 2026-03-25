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

/** Birthday overlay — shown once per session for logged-in celebrants on non-admin routes */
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
    if ((user.role !== 'Member' && user.role !== 'Admin')) return;

    // Only show once per browser session
    const sessionKey = `bday_shown_${user.id}_${new Date().toDateString()}`;
    if (sessionStorage.getItem(sessionKey)) { setChecked(true); return; }

    Promise.all([getBirthdayData({}), getMyProfile({})])
      .then(([bday, profile]) => {
        if (!bday.enabled || !profile.dateOfBirth) return;
        const dob = new Date(profile.dateOfBirth);
        const now = new Date();
        const isBirthday =
          dob.getUTCMonth() === now.getUTCMonth() &&
          dob.getUTCDate() === now.getUTCDate();
        if (isBirthday) {
          const firstName = [user.firstName, user.lastName].filter(Boolean).join(' ').split(' ')[0]
            || user.email.split('@')[0];
          setOverlayData({ name: firstName, animStyle: bday.style, colorScheme: bday.colorScheme });
          sessionStorage.setItem(sessionKey, '1');
        }
      })
      .catch(() => {})
      .finally(() => setChecked(true));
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
