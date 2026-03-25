import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getPublicEvents, registerForEvent, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicEventsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin, Users, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type Event = GetPublicEventsOutputType['events'][0];

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '' });
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: `/events/${id}` }).catch(() => {});
    getPublicEvents({}).then(r => {
      const found = r.events.find(e => e.id === id);
      setEvent(found ?? null);
    }).finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSubmitting(true);
    try {
      const res = await registerForEvent({ eventId: id, ...form });
      if (res.success) { setRegistered(true); toast.success(res.message); }
      else toast.error(res.message);
    } catch { toast.error('Registration failed. Please try again.'); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div className="container mx-auto px-4 py-10 max-w-3xl space-y-4"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></div>;
  if (!event) return <div className="container mx-auto px-4 py-20 text-center"><p className="text-muted-foreground">Event not found.</p><Button asChild variant="link" className="mt-2"><Link to="/events">Back to Events</Link></Button></div>;

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4"><Link to="/events" className="flex items-center gap-1"><ArrowLeft size={15} />Back to Events</Link></Button>

      {event.coverImageUrl && <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-64 object-cover rounded-xl mb-6" />}
      
      <h1 className="text-3xl font-bold mb-3">{event.eventTitle}</h1>
      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-6">
        {event.location && <span className="flex items-center gap-1"><MapPin size={15} />{event.location}</span>}
        {event.eventDate && <span className="flex items-center gap-1"><CalendarDays size={15} />{format(new Date(event.eventDate), 'MMMM d, yyyy · h:mm a')}</span>}
        {event.maxAttendees && <span className="flex items-center gap-1"><Users size={15} />Max {event.maxAttendees} attendees</span>}
      </div>
      {event.description && <p className="text-muted-foreground mb-8 leading-relaxed">{event.description}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Register for this Event</CardTitle>
        </CardHeader>
        <CardContent>
          {registered ? (
            <div className="flex flex-col items-center py-6 gap-3 text-center">
              <CheckCircle2 size={48} className="text-green-500" />
              <p className="font-semibold text-lg">You're registered!</p>
              <p className="text-muted-foreground text-sm">We look forward to seeing you there.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div><Label>Full Name *</Label><Input required placeholder="Your full name" value={form.fullName} onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} /></div>
              <div><Label>Email *</Label><Input required type="email" placeholder="your@email.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
              <div><Label>Phone (optional)</Label><Input placeholder="+1 234 567 8900" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? 'Registering...' : 'Register Now'}</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
