import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPublicEvents, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicEventsOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';

type Event = GetPublicEventsOutputType['events'][0];

export default function EventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/events' }).catch(() => {});
    getPublicEvents({}).then(r => setEvents(r.events)).finally(() => setLoading(false));
  }, []);

  const filtered = events.filter(e =>
    e.eventTitle?.toLowerCase().includes(search.toLowerCase()) ||
    e.location?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <h1 className="text-3xl font-bold mb-2">Events</h1>
      <p className="text-muted-foreground mb-6">Join us at our upcoming Bengali community events and meetups. Click the events you want to register for.</p>

      <Input placeholder="Search by title or location..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm mb-8" />

      {loading ? (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
          {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-52 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No events found.</div>
      ) : (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
          {filtered.map(event => (
            <Link to={`/events/${event.id}`} key={event.id}>
              <Card className="h-full hover:shadow-md transition-shadow overflow-hidden group">
                {event.coverImageUrl ? (
                  <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-40 bg-primary/10 flex items-center justify-center text-4xl">🌿</div>
                )}
                <CardContent className="p-4 space-y-2">
                  <h3 className="font-semibold text-foreground text-base">{event.eventTitle}</h3>
                  {event.description && <p className="text-xs text-muted-foreground font-semibold line-clamp-2">{event.description}</p>}
                  <div className="flex flex-col gap-1 mt-2">
                    {event.location && <span className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={11} />{event.location}</span>}
                    {event.eventDate && <span className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays size={11} />{format(new Date(event.eventDate), 'MMMM d, yyyy · h:mm a')}</span>}
                    {event.maxAttendees && <span className="text-xs text-muted-foreground flex items-center gap-1"><Users size={11} />Max {event.maxAttendees} attendees</span>}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
