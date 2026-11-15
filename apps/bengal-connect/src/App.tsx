import { useEffect, useRef, useState, createContext, useContext, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { Toaster } from '@project/components/ui/sonner';
import Navbar from '@/components/Navbar';
import HomePage from '@/pages/HomePage';
import EventsPage from '@/pages/EventsPage';
import EventDetailPage from '@/pages/EventDetailPage';
import MediaPage from '@/pages/MediaPage';
import AnnouncementsPage from '@/pages/AnnouncementsPage';
import AdminPage from '@/pages/AdminPage';
import SuperAdminPage from '@/pages/SuperAdminPage';
import VolunteerPage from '@/pages/VolunteerPage';
import ZoneMembersPage from '@/pages/ZoneMembersPage';
import RegisterPage from '@/pages/RegisterPage';
import ProfilePage from '@/pages/ProfilePage';
import StoriesPage from '@/pages/StoriesPage';
import SubmitStoryPage from '@/pages/SubmitStoryPage';
import MemberDirectoryPage from '@/pages/MemberDirectoryPage';
import MedicalProfessionalsPage from '@/pages/MedicalProfessionalsPage';
import FormPage from '@/pages/FormPage';
import MySubmissionsPage from '@/pages/MySubmissionsPage';
import CustomPageView from '@/pages/CustomPageView';
import CommunityRulesPage from '@/pages/CommunityRulesPage';
import InfluencerPage from '@/pages/InfluencerPage';
import PublicInfluencersPage from '@/pages/PublicInfluencersPage';
import SportsPage from '@/pages/SportsPage';
import SportsOrganiserPage from '@/pages/SportsOrganiserPage';
import EventApproverPage from '@/pages/EventApproverPage';
import MemberRegistrationViewPage from '@/pages/MemberRegistrationViewPage';
import PhotowalkVotingPage from '@/pages/PhotowalkVotingPage';
import MatchLabPage from '@/pages/MatchLabPage';
import PageBackground from '@/components/PageBackground';
import PublicChatbot from '@/components/PublicChatbot';
import BirthdayOverlay from '@/components/BirthdayOverlay';
import NdaBanner from '@/components/NdaBanner';
import MaintenanceScreen from '@/components/MaintenanceScreen';
import { getBirthdayData, getMyProfile, verifyAndApproveMember, getNavConfig, logApiError, getSiteSettings } from 'zitejs/api';
import type { GetNavConfigOutputType, GetMyProfileOutputType, GetBirthdayDataOutputType, GetSiteSettingsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { getCached, setCache } from '@/lib/sessionCache';

type GateState = 'idle' | 'checking' | 'needs-registration' | 'rejected';

// ── Shared App Data Context ─────────────────────────────────────────────────
export interface AppData {
  profile: GetMyProfileOutputType | null;
  siteSettings: GetSiteSettingsOutputType | null;
  birthdayData: GetBirthdayDataOutputType | null;
  navConfig: GetNavConfigOutputType | null;
  refreshProfile: () => void;
}
const AppDataContext = createContext<AppData>({
  profile: null, siteSettings: null, birthdayData: null, navConfig: null,
  refreshProfile: () => {},
});
export function useAppData() { return useContext(AppDataContext); }
/** @deprecated use useAppData().navConfig */
export function useNavConfig() { return useContext(AppDataContext).navConfig; }

// ── Access-gated route wrapper ────────────────────────────────────────────────
function AccessGatedRoute({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navConfig = useNavConfig();

  // Still loading auth or navConfig — render children (avoid flash)
  if (isLoading || navConfig === null) return <>{children}</>;

  // Admins always have access
  if (user?.role === 'Admin' || user?.role === 'Super Admin') return <>{children}</>;

  const isHidden = navConfig.hiddenSlugs.includes(slug);
  if (!isHidden) return <>{children}</>;

  // Page is restricted — show access denied / login prompt
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center gap-4">
      <div className="text-5xl">🔒</div>
      <h2 className="text-xl font-bold text-foreground">Access Restricted</h2>
      <p className="text-muted-foreground text-sm max-w-xs">
        {user
          ? "You don't have permission to view this page."
          : 'Please sign in to access this page.'}
      </p>
      {!user && (
        <Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>
          Sign In
        </Button>
      )}
    </div>
  );
}

/** Birthday overlay — shown once per session for logged-in celebrants */
function BirthdayGate() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const { birthdayData, profile } = useAppData();
  const [overlayData, setOverlayData] = useState<{
    name: string; animStyle: string; colorScheme: string;
  } | null>(null);
  const hasChecked = useRef(false);
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (isLoading || !user) return;
    if (isAdminRoute) return;
    if (hasChecked.current) return;
    if (!birthdayData || !profile) return;
    hasChecked.current = true;

    if (!birthdayData.enabled) return;
    if (!profile.dateOfBirth || profile.status !== 'Approved') return;
    const localNow = new Date();
    const todayMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const todayDD = String(localNow.getDate()).padStart(2, '0');
    const parts = profile.dateOfBirth.split('T')[0].split('-');
    if (parts[1] === todayMM && parts[2]?.slice(0, 2) === todayDD) {
      const firstName = user.firstName?.trim() || user.email.split('@')[0];
      setOverlayData({ name: firstName, animStyle: birthdayData.style, colorScheme: birthdayData.colorScheme });
    }
  }, [user, isLoading, isAdminRoute, birthdayData, profile]);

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
  const { user, isLoading: rawIsLoading, logout, loginWithRedirect } = useAuth();
  // Only treat auth as "loading" during the very first check — background
  // session re-checks (tab/window focus) must not unmount the whole app.
  const authReadyOnce = useRef(false);
  if (!rawIsLoading) authReadyOnce.current = true;
  const isLoading = rawIsLoading && !authReadyOnce.current;
  const location = useLocation();
  const hasVerified = useRef(false);
  const [gateState, setGateState] = useState<GateState>('idle');
  const [navConfig, setNavConfig] = useState<GetNavConfigOutputType | null>(null);

  // ── Shared app data (fetched once, shared via context) ──
  const [profile, setProfile] = useState<GetMyProfileOutputType | null>(null);
  const [siteSettings, setSiteSettings] = useState<GetSiteSettingsOutputType | null>(null);
  const [birthdayData, setBirthdayData] = useState<GetBirthdayDataOutputType | null>(null);

  // ── Maintenance check comes first; nothing else loads until it passes ──
  const [settingsReady, setSettingsReady] = useState(false);
  const isAdminUser = user?.role === 'Admin' || user?.role === 'Super Admin';
  const ms = siteSettings?.settings;
  const underMaintenance = !isLoading && !isAdminUser && !!ms && (user ? ms['maintenanceMembers'] === 'true' : ms['maintenancePublic'] === 'true');
  const canLoad = settingsReady && !underMaintenance;

  const refreshProfile = useCallback(() => {
    if (!user) return;
    getMyProfile({}).then(setProfile).catch(() => {});
  }, [user]);

  // Fetch profile once when user logs in
  useEffect(() => {
    if (isLoading || !canLoad) return;
    if (user) {
      const t = setTimeout(() => {
        getMyProfile({}).then(setProfile).catch(() => {});
      }, 300);
      return () => clearTimeout(t);
    } else {
      setProfile(null);
    }
  }, [user, isLoading, canLoad]);

  // Fetch site settings once (public, no auth needed)
  const settingsFetched = useRef(false);
  useEffect(() => {
    if (settingsFetched.current) return;
    settingsFetched.current = true;
    getSiteSettings({}).then(setSiteSettings).catch(() => {}).finally(() => setSettingsReady(true));
  }, []);

  // Fetch birthday data once for logged-in users
  useEffect(() => {
    if (isLoading || !user || !canLoad) return;
    const localNow = new Date();
    const localMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const localDD = String(localNow.getDate()).padStart(2, '0');
    const t = setTimeout(() => {
      getBirthdayData({ todayDate: `${localMM}-${localDD}` }).then(setBirthdayData).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [user, isLoading, canLoad]);

  // ── Global error catcher — captures unhandled frontend errors ──
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      logApiError({
        endpoint: 'window.onerror',
        errorMessage: event.message || 'Unknown error',
        stackTrace: event.error?.stack ?? `at ${event.filename}:${event.lineno}:${event.colno}`,
        severity: 'Error',
        userEmail: user?.email,
        userAgent: navigator.userAgent,
      }).catch(() => {});
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
      const msg = event.reason?.message ?? String(event.reason ?? 'Unhandled promise rejection');
      const stack = event.reason?.stack ?? '';
      logApiError({
        endpoint: 'unhandledrejection',
        errorMessage: msg.slice(0, 2000),
        stackTrace: stack.slice(0, 10000) || undefined,
        severity: 'Error',
        userEmail: user?.email,
        userAgent: navigator.userAgent,
      }).catch(() => {});
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, [user?.email]);

  const isApproved = user?.role === 'Member' || user?.role === 'Admin' || user?.role === 'Super Admin';
  const isOnRegisterPage = location.pathname === '/register';

  // Fetch nav config — with 15-min sessionStorage cache
  const lastNavFetchKey = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (isLoading || !canLoad) return;
    const key = user?.id ?? '__anon__';
    if (lastNavFetchKey.current === key) return;
    lastNavFetchKey.current = key;

    const cacheKey = `bbb_navConfig_${key}`;
    const cached = getCached<GetNavConfigOutputType>(cacheKey);
    if (cached) { setNavConfig(cached); return; }

    const t = setTimeout(() => {
      getNavConfig({ email: user?.email }).then(data => {
        setNavConfig(data);
        setCache(cacheKey, data);
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [isLoading, user, canLoad]);

  // Verify member registration status — only for logged-in users
  useEffect(() => {
    if (!canLoad) return;
    if (isLoading || !user) {
      hasVerified.current = false;
      setGateState('idle');
      return;
    }

    if (isApproved) {
      setGateState('idle');
      return;
    }

    if (hasVerified.current) return;
    hasVerified.current = true;
    setGateState('checking');

    verifyAndApproveMember({})
      .then(result => {
        if (result.approved) {
          window.location.reload();
        } else if (result.message?.toLowerCase().includes('reject')) {
          setGateState('rejected');
        } else {
          setGateState('needs-registration');
        }
      })
      .catch(() => setGateState('needs-registration'));
  }, [user, isLoading, isApproved, canLoad]);

  // Show loading spinner only while auth SDK is initializing
  if (isLoading || !settingsReady) {
    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  // ── Maintenance mode (Admins & Super Admins always bypass) ──
  if (underMaintenance) {
    return (
      <MaintenanceScreen
        message={ms?.['maintenanceMessage']?.trim() || "We're making some improvements. Please check back soon!"}
        loggedIn={!!user}
        onLogin={() => loginWithRedirect({ redirectUrl: window.location.href })}
        onLogout={() => logout()}
      />
    );
  }

  // ── Checking spinner (only for logged-in users going through verification) ──
  if (user && gateState === 'checking') {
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
  if (user && gateState === 'rejected') {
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

  if (user && isApproved && isOnRegisterPage) {
    return (
      <div className="min-h-screen text-foreground flex flex-col" style={{ backgroundColor: 'transparent' }}>
        <Navigate to="/profile" replace />
      </div>
    );
  }

  if (user && gateState === 'needs-registration') {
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
    <AppDataContext.Provider value={{ profile, siteSettings, birthdayData, navConfig, refreshProfile }}>
      <BirthdayGate />
      <NdaBanner />
      <PageBackground />
      <div className="min-h-screen text-foreground flex flex-col" style={{ backgroundColor: 'transparent' }}>
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<AccessGatedRoute slug="events"><EventsPage /></AccessGatedRoute>} />
            <Route path="/events/:id" element={<AccessGatedRoute slug="events"><EventDetailPage /></AccessGatedRoute>} />
            <Route path="/media" element={<AccessGatedRoute slug="media"><MediaPage /></AccessGatedRoute>} />
            <Route path="/announcements" element={<AccessGatedRoute slug="announcements"><AnnouncementsPage /></AccessGatedRoute>} />
            <Route path="/stories" element={<AccessGatedRoute slug="stories"><StoriesPage /></AccessGatedRoute>} />
            <Route path="/stories/submit" element={<AccessGatedRoute slug="stories"><SubmitStoryPage /></AccessGatedRoute>} />
            <Route path="/members" element={<AccessGatedRoute slug="members"><MemberDirectoryPage /></AccessGatedRoute>} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/super" element={<SuperAdminPage />} />
            <Route path="/volunteer" element={<VolunteerPage />} />
            <Route path="/volunteer/zones" element={<ZoneMembersPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/forms/:formId" element={<FormPage />} />
            <Route path="/my-submissions" element={<MySubmissionsPage />} />
            <Route path="/community-rules" element={<CommunityRulesPage />} />
            <Route path="/influencer" element={<InfluencerPage />} />
            <Route path="/influencers" element={<PublicInfluencersPage />} />
            <Route path="/sports" element={<SportsPage />} />
            <Route path="/sports/organise" element={<SportsOrganiserPage />} />
            <Route path="/events/approver" element={<EventApproverPage />} />
            <Route path="/members/medical" element={<MedicalProfessionalsPage />} />
            <Route path="/members/mrv" element={<MemberRegistrationViewPage />} />
            <Route path="/photowalk-vote" element={<PhotowalkVotingPage />} />
            <Route path="/match-lab" element={<MatchLabPage />} />
            <Route path="/pages/:slug" element={<CustomPageView />} />
          </Routes>
        </main>
        {/* Hide footer on full-height pages (member directory, custom pages) so it doesn't sit above the mobile keyboard */}
        {!location.pathname.startsWith('/members') && !location.pathname.startsWith('/pages/') && <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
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
        </footer>}
        <Toaster />
        <PublicChatbot />
      </div>
    </AppDataContext.Provider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
