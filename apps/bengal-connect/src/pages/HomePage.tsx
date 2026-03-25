import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPublicEvents, getPublicAnnouncements } from 'zite-endpoints-sdk';
import type { GetPublicEventsOutputType, GetPublicAnnouncementsOutputType } from 'zite-endpoints-sdk';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin, Bell, ChevronRight, Users } from 'lucide-react';
import { format } from 'date-fns';
import { trackTelemetry } from 'zite-endpoints-sdk';

type Event = GetPublicEventsOutputType['events'][0];
type Announcement = GetPublicAnnouncementsOutputType['announcements'][0];

const categoryColor: Record<string, string> = {
  Meetup: 'bg-green-100 text-green-700 border-green-200',
  Event: 'bg-blue-100 text-blue-700 border-blue-200',
  General: 'bg-gray-100 text-gray-700 border-gray-200',
};

export default function HomePage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/' }).catch(() => {});
    Promise.all([getPublicEvents({}), getPublicAnnouncements({})]).then(([e, a]) => {
      setEvents(e.events.slice(0, 3));
      setAnnouncements(a.announcements.slice(0, 4));
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative bg-gradient-to-br from-primary/10 via-background to-background py-20 px-4">
        <div className="container mx-auto max-w-3xl text-center">
          <div className="text-6xl mb-4">🌿</div>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-4">Bongo Buddies in Bengaluru</h1>
          <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
            Connect, celebrate, and grow together. A home for Bengalis around the world — events, meetups, and culture.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button asChild size="lg"><Link to="/events">Browse Events</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/announcements">Announcements</Link></Button>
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
      <section className="bg-muted/40 py-12">
        <div className="container mx-auto px-4 max-w-5xl">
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
    </div>
  );
}
