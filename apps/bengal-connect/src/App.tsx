import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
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
import PageBackground from '@/components/PageBackground';

export default function App() {
  return (
    <BrowserRouter>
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
          </Routes>
        </main>
        <footer className="border-t border-border py-6 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} BBB Community · Built with ❤️ for the culture</p>
          <div className="flex sm:flex-row justify-center items-center">
            <Link to="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t" className="font-bold flex items-center gap-1">
              <img
                src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/f4LVaBHzBHq2iYpxpMsNiREylF3p6gtH_whatsapp-logo-whatsapp-icon-whatsapp-transparent-free-png.webp"
                alt="WhatsApp"
                className="w-16 h-16 object-contain"
              />
            </Link>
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
    </BrowserRouter>
  );
}
