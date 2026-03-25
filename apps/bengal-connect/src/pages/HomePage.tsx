import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPublicEvents, getPublicAnnouncements, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicEventsOutputType, GetPublicAnnouncementsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin, Bell, ChevronRight, Users, ChevronLeft } from 'lucide-react';
import { format } from 'date-fns';

type Event = GetPublicEventsOutputType['events'][0];
type Announcement = GetPublicAnnouncementsOutputType['announcements'][0];

const categoryColor: Record<string, string> = {
  Meetup: 'bg-green-100 text-green-700 border-green-200',
  Event: 'bg-blue-100 text-blue-700 border-blue-200',
  General: 'bg-gray-100 text-gray-700 border-gray-200',
};

const heroSlides = [
  {
    url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1600&q=80',
    label: 'Durga Puja',
    caption: 'The grandest festival of Bengal',
  },
  {
    url: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=1600&q=80',
    label: 'Howrah Bridge',
    caption: 'The iconic bridge of Kolkata',
  },
  {
    url: 'https://images.unsplash.com/photo-1626015365107-338e66f6dc4e?w=1600&q=80',
    label: 'Prinsep Ghat',
    caption: 'Evening bliss on the Ganges',
  },
  {
    url: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=1600&q=80',
    label: 'Kolkata Streets',
    caption: 'The city of joy, alive and vibrant',
  },
  {
    url: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1600&q=80',
    label: 'Coffee House',
    caption: 'Where ideas were born over a cup of chai',
  },
];

const galleryStrip = [
  { url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80', label: 'Durga Puja' },
  { url: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&q=80', label: 'Howrah Bridge' },
  { url: 'https://images.unsplash.com/photo-1626015365107-338e66f6dc4e?w=600&q=80', label: 'Prinsep Ghat' },
  { url: 'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=600&q=80', label: 'Kolkata Streets' },
  { url: 'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=600&q=80', label: 'Coffee House' },
];

export default function HomePage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/' }).catch(() => {});
    Promise.all([getPublicEvents({}), getPublicAnnouncements({})]).then(([e, a]) => {
      setEvents(e.events.slice(0, 3));
      setAnnouncements(a.announcements.slice(0, 4));
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setSlide(s => (s + 1) % heroSlides.length), 5000);
    return () => clearInterval(timer);
  }, []);

  const prev = () => setSlide(s => (s - 1 + heroSlides.length) % heroSlides.length);
  const next = () => setSlide(s => (s + 1) % heroSlides.length);

  return (
    <div>
      {/* Hero Slideshow */}
      <section className="relative h-[90vh] min-h-[500px] overflow-hidden">
        {heroSlides.map((img, i) => (
          <div
            key={i}
            className="absolute inset-0 transition-opacity duration-1000"
            style={{ opacity: i === slide ? 1 : 0 }}
          >
            <img src={img.url} alt={img.label} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/70" />
          </div>
        ))}

        {/* Content */}
        <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-4">
          <div className="text-5xl mb-4">🌿</div>
          <h1 className="text-4xl md:text-6xl font-bold text-white mb-3 drop-shadow-lg">Bongo Buddies in Bengaluru</h1>
          <p className="text-lg md:text-xl text-white/85 mb-2 max-w-xl drop-shadow">
            {heroSlides[slide].caption}
          </p>
          <span className="text-sm text-amber-300 font-medium mb-8 tracking-widest uppercase">{heroSlides[slide].label}</span>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button asChild size="lg" className="bg-primary hover:bg-primary/90 shadow-lg">
              <Link to="/events">Browse Events</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-white text-white hover:bg-white/20 backdrop-blur-sm">
              <Link to="/announcements">Announcements</Link>
            </Button>
          </div>
        </div>

        {/* Arrows */}
        <button onClick={prev} className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-colors backdrop-blur-sm">
          <ChevronLeft size={22} />
        </button>
        <button onClick={next} className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-black/30 hover:bg-black/50 text-white rounded-full p-2 transition-colors backdrop-blur-sm">
          <ChevronRight size={22} />
        </button>

        {/* Dots */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex gap-2">
          {heroSlides.map((_, i) => (
            <button key={i} onClick={() => setSlide(i)} className={`w-2.5 h-2.5 rounded-full transition-all ${i === slide ? 'bg-amber-400 scale-125' : 'bg-white/50'}`} />
          ))}
        </div>
      </section>

      {/* Gallery Strip */}
      <section className="py-10 bg-muted/30">
        <div className="container mx-auto px-4 max-w-5xl">
          <h2 className="text-xl font-bold text-center mb-6 text-foreground">🎨 A Slice of Bengal</h2>
          <div className="grid grid-cols-5 gap-2">
            {galleryStrip.map((img, i) => (
              <div key={i} className="relative group overflow-hidden rounded-xl aspect-square shadow">
                <img src={img.url} alt={img.label} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                  <span className="text-white text-xs font-semibold">{img.label}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Announcements */}
      <section className="container mx-auto px-4 py-12 max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2"><Bell size={22} className="text-primary" /> Latest Notices</h2>
          <Button asChild variant="ghost" size="sm"><Link to="/announcements" className="flex items-center gap-1">See all <ChevronRight size={16} /></Link></Button>
        </div>
        {loading ? (
          <div className="grid sm:grid-cols-2 gap-4">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
        ) : announcements.length === 0 ? (
          <p className="text-muted-foreground">No announcements yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {announcements.map(a => (
              <Card key={a.id} className="hover:shadow-md transition-shadow">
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
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      <section className="relative py-16 overflow-hidden">
        {/* decorative background */}
        <div className="absolute inset-0 opacity-10 bg-[url('https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1600&q=40')] bg-cover bg-center" />
        <div className="absolute inset-0 bg-primary/5" />
        <div className="relative container mx-auto px-4 max-w-5xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold flex items-center gap-2"><CalendarDays size={22} className="text-primary" /> Upcoming Events</h2>
            <Button asChild variant="ghost" size="sm"><Link to="/events" className="flex items-center gap-1">See all <ChevronRight size={16} /></Link></Button>
          </div>
          {loading ? (
            <div className="grid sm:grid-cols-3 gap-4">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-48 rounded-xl" />)}</div>
          ) : events.length === 0 ? (
            <p className="text-muted-foreground">No upcoming events.</p>
          ) : (
            <div className="grid sm:grid-cols-3 gap-4">
              {events.map(event => (
                <Link to={`/events/${event.id}`} key={event.id}>
                  <Card className="h-full hover:shadow-md transition-shadow overflow-hidden">
                    {event.coverImageUrl && <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-36 object-cover" />}
                    <CardContent className="p-4 space-y-2">
                      <h3 className="font-semibold text-foreground">{event.eventTitle}</h3>
                      {event.location && <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={11} />{event.location}</p>}
                      {event.eventDate && <p className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays size={11} />{format(new Date(event.eventDate), 'MMM d, yyyy')}</p>}
                      {event.maxAttendees && <p className="text-xs text-muted-foreground flex items-center gap-1"><Users size={11} />Up to {event.maxAttendees} attendees</p>}
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer Banner */}
      <section className="relative h-48 overflow-hidden">
        <img src="https://images.unsplash.com/photo-1587474260584-136574528ed5?w=1600&q=70" alt="Howrah Bridge" className="w-full h-full object-cover object-center" />
        <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
          <p className="text-white text-xl md:text-2xl font-semibold tracking-wide text-center px-4">আমরা বাংলার মানুষ — We are the people of Bengal 🌿</p>
        </div>
      </section>
    </div>
  );
}
