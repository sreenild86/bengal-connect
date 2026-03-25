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
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link to="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t" className="font-bold flex items-center gap-1">
              <img
                src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/f4LVaBHzBHq2iYpxpMsNiREylF3p6gtH_whatsapp-logo-whatsapp-icon-whatsapp-transparent-free-png.webp"
                alt="WhatsApp"
                className="w-24 h-24 object-contain"
              />
            </Link>
            <Link to="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t" className="font-bold flex items-center gap-1">
              <img
                src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/R70axAleAmKXkYBT24rLKU2fF54VqdsK_WhatsApp_logo_on_transparent_background.png"
                alt="WhatsApp"
                className="w-24 h-24 object-contain"
              />
            </Link>
          </div>
        </footer>
        <Toaster />
      </div>
    </BrowserRouter>
  );
}
