import { useState } from 'react';
import { adminGetEventRegistrations } from 'zite-endpoints-sdk';
import type { AdminGetEventRegistrationsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Download, RefreshCw, CalendarDays, Users } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type Registration = AdminGetEventRegistrationsOutputType['registrations'][0];
type EventOption = AdminGetEventRegistrationsOutputType['events'][0];

const statusColor: Record<string, string> = {
  Confirmed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Waitlisted: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  Cancelled: 'bg-red-100 text-red-800 border-red-200',
};

export default function EventRegistrationsAdminPanel() {
  const [events, setEvents] = useState<EventOption[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = async (eventId?: string) => {
    setLoading(true);
    try {
      const res = await adminGetEventRegistrations({
        eventId: eventId && eventId !== 'all' ? eventId : undefined,
      });
      setEvents(res.events);
      setRegistrations(res.registrations);
      setLoaded(true);
    } catch {
      toast.error('Failed to load registrations');
    } finally {
      setLoading(false);
    }
  };

  const handleEventChange = (val: string) => {
    setSelectedEventId(val);
    load(val);
  };

  const exportToExcel = () => {
    if (registrations.length === 0) { toast.error('No registrations to export.'); return; }

    const selectedEventName = events.find(e => e.id === selectedEventId)?.eventTitle ?? 'All Events';

    const headers = ['Full Name', 'Email', 'Phone', 'Event', 'Status', 'Registered At', 'Custom Responses'];

    const escape = (val?: string) => {
      if (!val) return '';
      const str = String(val).replace(/"/g, '""');
      return str.includes(',') || str.includes('\n') || str.includes('"') ? `"${str}"` : str;
    };

    const rows = registrations.map(r => [
      escape(r.fullName),
      escape(r.email),
      escape(r.phone),
      escape(r.eventTitle),
      escape(r.status),
      escape(r.registeredAt ? format(new Date(r.registeredAt), 'yyyy-MM-dd HH:mm') : undefined),
      escape(r.customResponses),
    ].join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = selectedEventName.replace(/[^a-z0-9]/gi, '_').slice(0, 40);
    a.download = `BBB_Registrations_${safeName}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${registrations.length} registrations`);
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <CalendarDays size={40} className="text-muted-foreground" />
        <p className="text-muted-foreground">Click below to load event registrations.</p>
        <Button onClick={() => load()} disabled={loading}>
          {loading ? 'Loading...' : 'Load Registrations'}
        </Button>
      </div>
    );
  }

  const selectedEventName = events.find(e => e.id === selectedEventId)?.eventTitle;

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex-1 min-w-[200px] max-w-xs">
          <Select value={selectedEventId} onValueChange={handleEventChange}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by event..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              {events.map(e => (
                <SelectItem key={e.id} value={e.id}>{e.eventTitle ?? '—'}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-muted-foreground flex items-center gap-1">
            <Users size={14} />{registrations.length} registrations
          </span>
          <Button variant="outline" size="sm" onClick={exportToExcel} disabled={registrations.length === 0}>
            <Download size={14} className="mr-1" />Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => load(selectedEventId)} disabled={loading}>
            <RefreshCw size={14} className={`mr-1 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>
      </div>

      {selectedEventName && (
        <p className="text-sm font-medium mb-3">
          Showing: <span className="text-primary">{selectedEventName}</span>
        </p>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : registrations.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Users size={36} className="mx-auto mb-3 opacity-30" />
          No registrations found{selectedEventId !== 'all' ? ' for this event' : ''}.
        </div>
      ) : (
        <div className="space-y-2">
          {registrations.map(r => {
            const colorClass = statusColor[r.status ?? ''] ?? 'bg-muted text-muted-foreground border-border';
            return (
              <div key={r.id} className="flex items-center gap-3 border border-border rounded-xl px-4 py-3 bg-card hover:shadow-sm transition-shadow">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm">{r.fullName ?? '—'}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${colorClass}`}>
                      {r.status ?? 'Confirmed'}
                    </span>
                  </div>
                  <div className="flex gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
                    {r.email && <span>{r.email}</span>}
                    {r.phone && <span>· {r.phone}</span>}
                    {r.eventTitle && selectedEventId === 'all' && <span>· 📅 {r.eventTitle}</span>}
                    {r.registeredAt && <span>· {format(new Date(r.registeredAt), 'MMM d, yyyy · h:mm a')}</span>}
                  </div>
                  {r.customResponses && (
                    <CustomResponses raw={r.customResponses} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CustomResponses({ raw }: { raw: string }) {
  let parsed: Record<string, string> = {};
  try { parsed = JSON.parse(raw); } catch { return null; }
  const entries = Object.entries(parsed).filter(([, v]) => v);
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 mt-1.5">
      {entries.map(([k, v]) => (
        <span key={k} className="text-xs bg-muted rounded px-2 py-0.5">
          <span className="font-medium">{k}:</span> {v}
        </span>
      ))}
    </div>
  );
}
