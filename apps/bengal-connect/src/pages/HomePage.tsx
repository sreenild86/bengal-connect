import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPublicEvents, getPublicAnnouncements, getHeroSlides, trackTelemetry, getMyProfile, getBirthdayData } from 'zite-endpoints-sdk';
import type { GetPublicEventsOutputType, GetPublicAnnouncementsOutputType, GetHeroSlidesOutputType, GetBirthdayDataOutputType } from 'zite-endpoints-sdk';
import HomeBirthdayBanner from '@/components/HomeBirthdayBanner';
import LiveVideoSection from '@/components/LiveVideoSection';
import YoutubeVideoSection from '@/components/YoutubeVideoSection';
import { useAuth } from 'zite-auth-sdk';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin, Bell, ChevronRight, Users, ChevronLeft, AlertCircle, X } from 'lucide-react';
import { format } from 'date-fns';
type Event = GetPublicEventsOutputType['events'][0];
type Announcement = GetPublicAnnouncementsOutputType['announcements'][0];
type Slide = GetHeroSlidesOutputType['slides'][0];
const categoryColor: Record<string, string> = {
  Meetup: 'bg-green-100 text-green-700 border-green-200',
  Event: 'bg-blue-100 text-blue-700 border-blue-200',
  General: 'bg-gray-100 text-gray-700 border-gray-200'
};
export default function HomePage() {
  const {
    user,
    isLoading: authLoading
  } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [heroSlides, setHeroSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [profileBannerDismissed, setProfileBannerDismissed] = useState(false);
  const [birthdayData, setBirthdayData] = useState<GetBirthdayDataOutputType | null>(null);

  // Check profile completeness — delayed to avoid competing with page-load requests
  useEffect(() => {
    if (authLoading || !user) return;
    const t = setTimeout(() => {
      getMyProfile({}).then(p => {
        if (!p.isProfileComplete) setProfileIncomplete(true);
      }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [user, authLoading]);

  useEffect(() => {
    // Fire telemetry immediately (fire-and-forget, low priority)
    trackTelemetry({
      eventType: 'page_view',
      page: '/',
      userAgent: navigator.userAgent,
      referrer: document.referrer,
    }).catch(() => {});

    // Stagger data fetches to stay under rate limits:
    // t=0ms:   hero slides (visual, highest priority)
    // t=200ms: events
    // t=350ms: announcements
    // t=500ms: birthday banner
    getHeroSlides({}).then(s => setHeroSlides(s.slides)).catch(() => {});

    const t1 = setTimeout(() => {
      getPublicEvents({}).then(e => setEvents(e.events.slice(0, 3))).catch(() => {}).finally(() => setLoading(false));
    }, 200);

    const t2 = setTimeout(() => {
      getPublicAnnouncements({}).then(a => setAnnouncements(a.announcements.slice(0, 4))).catch(() => {});
    }, 350);

    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  // Birthday data requires auth — only fetch when logged in
  useEffect(() => {
    if (authLoading || !user) return;
    const localNow = new Date();
    const localMM = String(localNow.getMonth() + 1).padStart(2, '0');
    const localDD = String(localNow.getDate()).padStart(2, '0');
    const t = setTimeout(() => {
      getBirthdayData({ todayDate: `${localMM}-${localDD}` }).then(bd => setBirthdayData(bd)).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [user, authLoading]);
  useEffect(() => {
    if (heroSlides.length < 2) return;
    const timer = setInterval(() => setSlide(s => (s + 1) % heroSlides.length), 5000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);
  const prev = () => setSlide(s => (s - 1 + heroSlides.length) % heroSlides.length);
  const next = () => setSlide(s => (s + 1) % heroSlides.length);
  const currentSlide = heroSlides[slide];
  return <div>
      {/* Profile Incomplete Banner */}
      {user && profileIncomplete && !profileBannerDismissed && <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
          <div className="container mx-auto max-w-5xl flex items-center gap-3">
            <AlertCircle size={18} className="text-amber-600 shrink-0" />
            <p className="text-sm text-amber-800 flex-1">
              <span className="font-semibold">Your profile is incomplete.</span>{' '}
              Please add your phone number and hometown so the community can connect with you.
            </p>
            <Link to="/profile">
              <Button size="sm" variant="outline" className="border-amber-400 text-amber-800 hover:bg-amber-100 shrink-0 text-xs">
                Complete Profile
              </Button>
            </Link>
            <button onClick={() => setProfileBannerDismissed(true)} className="text-amber-600 hover:text-amber-800 shrink-0">
              <X size={16} />
            </button>
          </div>
        </div>}

      {/* Birthday Banner */}
      {birthdayData && birthdayData.enabled && birthdayData.celebrants.length > 0 && (
        <HomeBirthdayBanner
          celebrants={birthdayData.celebrants}
          animStyle={birthdayData.style}
          colorScheme={birthdayData.colorScheme}
        />
      )}

      {/* Hero Slideshow */}
      <section className="relative h-[90vh] min-h-[500px] overflow-hidden bg-muted">
        {heroSlides.length === 0 && loading && <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-muted animate-pulse" />}
        {heroSlides.map((img, i) => <div key={img.id} className="absolute inset-0 transition-opacity duration-1000" style={{
        opacity: i === slide ? 1 : 0
      }}>
            <img src={img.imageUrl} alt={img.label} className="w-full h-full object-cover" onError={e => {
          (e.currentTarget as HTMLImageElement).src = 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Howrah_bridge_at_dusk.jpg/1280px-Howrah_bridge_at_dusk.jpg';
        }} />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/25 to-black/70" />
          </div>)}

        <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-4">
          <div className="container mx-auto px-4 absolute items-center justify-center h-48 w-48 top-0">
            <img src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/Hbp11G28gjj9kyUgi1KrIX7fKpOi6Jt4_Bongo_Buddies_cultural_emblem.png" alt="Bongo Buddies Bengaluru logo" className="w-48 h-48 object-cover" />
          </div>
          <div className="container mx-auto px-4 absolute items-center justify-center bottom-6">
            <h1 className='md:text-6xl font-bold text-white drop-shadow-lg text-5xl mt-12 mb-3'>বঙ্গ বাডিজ ইন বেঙ্গালুরু</h1>
            {currentSlide && <>
                <p className="text-lg md:text-xl text-white/85 mb-1 max-w-xl drop-shadow">{currentSlide.caption}</p>
                <span className="text-sm text-amber-300 font-semibold mb-8 tracking-widest uppercase">{currentSlide.label}</span>
              </>}
            {!currentSlide && <div className="mb-8" />}
            <div className="flex flex-wrap gap-3 justify-center">
              <Button asChild size="lg" className="shadow-lg"><Link to="/register">Register as a new member!</Link></Button>
              <Button asChild size="lg" variant="outline" className="border-white text-black hover:bg-white/20 backdrop-blur-sm"><Link to="/events">Browse Events</Link></Button>
            </div>
          </div>
        </div>

        {heroSlides.length > 1 && <>
            <button onClick={prev} className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-colors backdrop-blur-sm"><ChevronLeft size={22} /></button>
            <button onClick={next} className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-colors backdrop-blur-sm"><ChevronRight size={22} /></button>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex gap-2">
              {heroSlides.map((_, i) => <button key={i} onClick={() => setSlide(i)} className={`w-2.5 h-2.5 rounded-full transition-all ${i === slide ? 'bg-amber-400 scale-125' : 'bg-white/50'}`} />)}
            </div>
          </>}
      </section>

      {/* Live Video Section */}
      <LiveVideoSection />

      {/* YouTube Community Videos */}
      <YoutubeVideoSection />

      {/* Announcements */}
      <section className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2"><Bell size={22} className="text-primary" /> Latest Announcements</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/announcements" className="flex items-center gap-1">See all <ChevronRight size={16} /></Link></Button>
        </div>
        {loading ? <div className="grid sm:grid-cols-2 gap-4">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div> : announcements.length === 0 ? <p className="text-muted-foreground">No announcements yet.</p> : <div className="grid sm:grid-cols-2 gap-4">
            {announcements.map(a => <Card key={a.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-semibold">{a.title}</CardTitle>
                    {a.category && <span className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${categoryColor[a.category] ?? categoryColor.General}`}>{a.category}</span>}
                  </div>
                </CardHeader>
                <CardContent className="pt-0 space-y-1">
                  {a.content && <p className="text-sm text-muted-foreground line-clamp-2">{a.content}</p>}
                  <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                    {a.location && <span className="flex items-center gap-1"><MapPin size={11} />{a.location}</span>}
                    {a.eventDate && <span className="flex items-center gap-1"><CalendarDays size={11} />{format(new Date(a.eventDate), 'MMM d, yyyy')}</span>}
                  </div>
                </CardContent>
              </Card>)}
          </div>}
      </section>

      {/* Upcoming Events */}
      <section className="bg-muted/40 py-16">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold flex items-center gap-2"><CalendarDays size={22} className="text-primary" /> Upcoming Events</h2>
            <Button asChild variant="ghost" size="sm"><Link to="/events" className="flex items-center gap-1">See all <ChevronRight size={16} /></Link></Button>
          </div>
          {loading ? <div className="grid sm:grid-cols-3 gap-4">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}</div> : events.length === 0 ? <p className="text-muted-foreground">No upcoming events.</p> : <div className="grid sm:grid-cols-3 gap-4">
              {events.map(event => <Link to={`/events/${event.id}`} key={event.id}>
                  <Card className="h-full hover:shadow-md transition-shadow overflow-hidden">
                    {event.coverImageUrl && <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-36 object-cover" />}
                    <CardContent className="p-4 space-y-2">
                      <h3 className="font-semibold text-foreground">{event.eventTitle}</h3>
                      {event.location && <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={11} />{event.location}</p>}
                      {event.eventDate && <p className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays size={11} />{format(new Date(event.eventDate), 'MMM d, yyyy')}</p>}
                      {event.maxAttendees && <p className="text-xs text-muted-foreground flex items-center gap-1"><Users size={11} />Up to {event.maxAttendees} attendees</p>}
                    </CardContent>
                  </Card>
                </Link>)}
            </div>}
        </div>
      </section>

      {/* Footer Banner */}
      {heroSlides.length > 0 && heroSlides[0].imageUrl && <section className="relative h-48 overflow-hidden">
          <img src={heroSlides[0].imageUrl} alt="" className="w-full h-full object-cover object-center" />
          <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
            <p className="text-white text-xl md:text-2xl font-semibold tracking-wide text-center px-4">আমরা বাংলার মানুষ — We are the people of Bengal 🌿</p>
          </div>
        </section>}
    </div>;
}