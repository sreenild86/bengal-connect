import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getPublicEvents } from 'zitejs/api';
import type { GetPublicEventsOutputType } from 'zitejs/api';
import { getMyEventRegistrations } from 'zitejs/api';
import type { GetMyEventRegistrationsOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { CalendarDays, MapPin, Users, Lock, Ticket, QrCode, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';

type Event = GetPublicEventsOutputType['events'][0];

export default function EventsPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showMyRegs, setShowMyRegs] = useState(false);
  const [myRegs, setMyRegs] = useState<GetMyEventRegistrationsOutputType['registrations']>([]);
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [qrReg, setQrReg] = useState<GetMyEventRegistrationsOutputType['registrations'][0] | null>(null);

  useEffect(() => {
    getPublicEvents({ userEmail: user?.email ?? '' }).then(r => setEvents(r.events)).finally(() => setLoading(false));
  }, [user]);

  // Filter by search AND by visibility (hide Members Only if not logged in)
  const filtered = events.filter(e => {
    const vis = (e as any).visibility ?? 'Public';
    if (vis === 'Members Only' && !user) return false; // hide from public
    return (
      e.eventTitle?.toLowerCase().includes(search.toLowerCase()) ||
      e.location?.toLowerCase().includes(search.toLowerCase())
    );
  });

  // Count how many members-only events are hidden
  const hiddenCount = !authLoading && !user
    ? events.filter(e => (e as any).visibility === 'Members Only').length
    : 0;

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-2">Events</h1>
          <p className="font-semibold">Join us at our upcoming Bengali community events and meetups.</p>
        </div>
        {user && (
          <Button variant="outline" className="gap-1.5 shrink-0" onClick={() => {
            setShowMyRegs(true); setLoadingRegs(true);
            getMyEventRegistrations({}).then(r => setMyRegs(r.registrations)).catch(() => {}).finally(() => setLoadingRegs(false));
          }}>
            <Ticket size={14} /> My Registrations
          </Button>
        )}
      </div>

      <Input placeholder="Search by title or location..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-sm mb-6" />

      {/* Banner for hidden members-only events */}
      {hiddenCount > 0 && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
          <Lock size={16} className="text-muted-foreground shrink-0" />
          <p className="text-sm text-muted-foreground flex-1">
            {hiddenCount} members-only event{hiddenCount > 1 ? 's are' : ' is'} not shown.{' '}
            <button
              onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}
              className="text-primary underline underline-offset-2 hover:opacity-80"
            >
              Sign in to see all events
            </button>
          </p>
        </div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
          {Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-52 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No events found.</div>
      ) : (
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
          {filtered.map(event => {
            const vis = (event as any).visibility ?? 'Public';
            return (
              <Link to={`/events/${event.id}`} key={event.id}>
                <Card className="h-full hover:shadow-md transition-shadow overflow-hidden group relative">
                  {(event as any).displayStatus === 'Sold Out' && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none bg-white/40">
                      <div className="border-[5px] border-red-600 rounded-full px-8 py-4 -rotate-12 opacity-80">
                        <span className="text-red-600 text-3xl font-black uppercase tracking-widest">Sold Out</span>
                      </div>
                    </div>
                  )}
                  {event.coverImageUrl ? (
                    <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-40 bg-primary/10 flex items-center justify-center text-4xl">🌿</div>
                  )}
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-foreground text-base leading-tight">{event.eventTitle}</h3>
                      <div className="flex gap-1 shrink-0">
                        {((event as any).displayStatus === 'Upcoming' || event.status === 'Upcoming') && (event as any).displayStatus !== 'Sold Out' ? (
                          <Badge className="text-[10px] bg-orange-100 text-orange-700 border border-orange-200 hover:bg-orange-100">
                            🟡 Upcoming
                          </Badge>
                        ) : null}
                        {vis === 'Members Only' && (
                          <Badge variant="secondary" className="text-xs flex items-center gap-1">
                            <Lock size={10} />Members
                          </Badge>
                        )}
                      </div>
                    </div>
                    {event.description && <p className="text-xs text-muted-foreground font-semibold line-clamp-2">{event.description}</p>}
                    <div className="flex flex-col gap-1 mt-2">
                      {event.location && <span className="text-xs text-muted-foreground flex items-center gap-1"><MapPin size={11} />{event.location}</span>}
                      {event.eventDate && <span className="text-xs text-muted-foreground flex items-center gap-1"><CalendarDays size={11} />{format(new Date(event.eventDate), 'MMMM d, yyyy · h:mm a')}</span>}
{/* Max attendees hidden from public view */}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
      {/* My Registrations Dialog */}
      {showMyRegs && (
        <Dialog open onOpenChange={o => !o && setShowMyRegs(false)}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Ticket size={18} /> My Event Registrations</DialogTitle></DialogHeader>
            {loadingRegs ? (
              <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
            ) : myRegs.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <Ticket size={36} className="mx-auto mb-3 opacity-30" />
                <p className="font-medium">No event registrations yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {myRegs.map(r => (
                  <div key={r.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{r.eventTitle}</p>
                        {r.eventDate && <p className="text-xs text-muted-foreground">{format(new Date(r.eventDate), 'MMMM d, yyyy')}</p>}
                        <p className="text-xs text-muted-foreground mt-0.5">{r.numberOfPeople} {r.numberOfPeople > 1 ? 'people' : 'person'}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                        r.status === 'Approved' ? 'bg-green-100 text-green-700' :
                        r.status === 'Rejected' ? 'bg-red-100 text-red-600' :
                        'bg-amber-100 text-amber-700'
                      }`}>{r.status}</span>
                    </div>
                    {r.status === 'Approved' && (
                      <div className="mt-3 p-2.5 rounded-lg bg-green-50 border border-green-200 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Ticket size={14} className="text-green-600" />
                          <span className="text-xs font-semibold text-green-700">Pass: {r.entryPassId}</span>
                        </div>
                        <Button variant="outline" size="sm" className="h-7 gap-1 text-xs border-green-300 text-green-700 hover:bg-green-100" onClick={() => setQrReg(r)}>
                          <QrCode size={12} /> QR
                        </Button>
                      </div>
                    )}
                    <Button variant="ghost" size="sm" className="w-full mt-2 text-xs" asChild>
                      <Link to={`/events/${r.eventId}`}>View Event →</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* QR Code Dialog */}
      {qrReg && (
        <Dialog open onOpenChange={o => !o && setQrReg(null)}>
          <DialogContent className="max-w-xs">
            <DialogHeader><DialogTitle className="text-center text-base">Event Pass QR Code</DialogTitle></DialogHeader>
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="p-3 bg-white rounded-xl border border-border shadow-sm">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(`Name: ${qrReg.fullName}
Phone: ${qrReg.phone || 'N/A'}
Event: ${qrReg.eventTitle}
People: ${qrReg.numberOfPeople}
Entry Pass: ${qrReg.entryPassId}`)}`} alt="QR" className="w-[180px] h-[180px]" />
              </div>
              <p className="font-bold text-foreground">{qrReg.fullName}</p>
              <p className="text-sm text-primary font-medium">{qrReg.eventTitle}</p>
              <p className="text-xs text-muted-foreground">{qrReg.numberOfPeople} {qrReg.numberOfPeople > 1 ? 'people' : 'person'}</p>
              <p className="text-xs text-muted-foreground font-mono">{qrReg.entryPassId}</p>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
