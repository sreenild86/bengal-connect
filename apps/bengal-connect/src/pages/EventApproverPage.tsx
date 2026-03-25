import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import {
  eraGetEventRegistrations, eraUpdateRegistrationStatus,
  eraDeleteEventParticipant, eraExportEventRegistrations,
} from 'zite-endpoints-sdk';
import type { EraGetEventRegistrationsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { CalendarDays, CheckCircle2, XCircle, Trash2, Download, Search, Users, Settings, Image, ExternalLink } from 'lucide-react';

type Reg = EraGetEventRegistrationsOutputType['registrations'][0];
type Evt = EraGetEventRegistrationsOutputType['events'][0];

export default function EventApproverPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  if (isLoading || !user) return <PageSkeleton />;
  const isAdmin = user.role === 'Admin' || user.role === 'Super Admin';

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-accent text-primary-foreground px-4 py-1.5 rounded-full text-xs font-semibold mb-3">
          <Settings size={13} /> Event Approver Dashboard
        </div>
        <h1 className="text-2xl font-bold text-foreground">Event Registration Management</h1>
        <p className="text-muted-foreground text-sm mt-1">Review, approve, and manage event registrations</p>
      </div>
      <RegistrationManager isAdmin={isAdmin} />
    </div>
  );
}

function RegistrationManager({ isAdmin }: { isAdmin: boolean }) {
  const [events, setEvents] = useState<Evt[]>([]);
  const [registrations, setRegistrations] = useState<Reg[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);
  const [deletingReg, setDeletingReg] = useState<Reg | null>(null);
  const [exporting, setExporting] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);

  const load = useCallback(async (eventId?: string) => {
    setLoading(true);
    try {
      const res = await eraGetEventRegistrations({ eventId: eventId && eventId !== 'all' ? eventId : undefined });
      setEvents(res.events);
      setRegistrations(res.registrations);

      // On first load, auto-select the last event if available
      if (!initialLoaded) {
        setInitialLoaded(true);
        if (res.events.length > 0) {
          const lastEvent = res.events[res.events.length - 1];
          setSelectedEventId(lastEvent.id);
          // Re-fetch filtered for that event
          const filtered = await eraGetEventRegistrations({ eventId: lastEvent.id });
          setRegistrations(filtered.registrations);
        }
      }
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }, [initialLoaded]);

  useEffect(() => { load(); }, [load]);

  const handleEventChange = (val: string) => { setSelectedEventId(val); load(val); };

  const handleStatus = async (id: string, status: 'Approved' | 'Rejected') => {
    setUpdating(id);
    try {
      await eraUpdateRegistrationStatus({ id, status });
      toast.success(`Registration ${status.toLowerCase()}`);
      load(selectedEventId);
    } catch { toast.error('Failed'); }
    finally { setUpdating(null); }
  };

  const handleDelete = async () => {
    if (!deletingReg) return;
    try { await eraDeleteEventParticipant({ id: deletingReg.id }); toast.success('Participant removed'); load(selectedEventId); }
    catch { toast.error('Failed'); }
    setDeletingReg(null);
  };

  const handleExport = async () => {
    if (selectedEventId === 'all') { toast.error('Please select an event first'); return; }
    setExporting(true);
    try {
      const res = await eraExportEventRegistrations({ eventId: selectedEventId });
      const blob = new Blob(['\uFEFF' + res.csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${res.eventTitle.replace(/[^a-zA-Z0-9]/g, '_')}_approved_registrations.csv`;
      a.click(); URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch { toast.error('Export failed'); }
    finally { setExporting(false); }
  };

  const filtered = registrations.filter(r => {
    if (!search) return true;
    const q = search.toLowerCase();
    return r.fullName.toLowerCase().includes(q) || r.phone.includes(q) || r.email.toLowerCase().includes(q);
  });

  const pendingCount = registrations.filter(r => r.status === 'Pending').length;
  const approvedCount = registrations.filter(r => r.status === 'Approved').length;

  return (
    <>
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <StatCard icon={<Users size={16} className="text-primary" />} label="Total" value={registrations.length} />
        <StatCard icon={<CheckCircle2 size={16} className="text-green-600" />} label="Approved" value={approvedCount} />
        <StatCard icon={<CalendarDays size={16} className="text-amber-600" />} label="Pending" value={pendingCount} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Select value={selectedEventId} onValueChange={handleEventChange}>
          <SelectTrigger className="w-[220px]"><SelectValue placeholder="All Events" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Events</SelectItem>
            {events.map(e => <SelectItem key={e.id} value={e.id}>{e.eventTitle}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="relative flex-1 max-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…"
            className="flex h-9 w-full rounded-md border border-input bg-transparent pl-8 pr-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
        </div>
        <div className="flex-1" />
        <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={handleExport}
          disabled={exporting || selectedEventId === 'all' || approvedCount === 0}>
          <Download size={13} /> {exporting ? 'Exporting…' : 'Export Approved CSV'}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3,4].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed rounded-xl">
          <Users size={36} className="mx-auto mb-3 opacity-30" />
          <p>No registrations found.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-x-auto bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Phone</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Food</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">People</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Payment</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.fullName}</p>
                    <p className="text-xs text-muted-foreground">{r.email}</p>
                    {r.eventTitle && <p className="text-xs text-primary">{r.eventTitle}</p>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{r.phone || '—'}</td>
                  <td className="px-4 py-3">
                    {r.foodPreference ? (
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${r.foodPreference === 'Veg' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {r.foodPreference === 'Veg' ? '🥬' : '🍖'} {r.foodPreference}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{r.numberOfPeople}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3">
                    {r.paymentScreenshotUrl ? (
                      <a href={r.paymentScreenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                        <Image size={12} /> View <ExternalLink size={10} />
                      </a>
                    ) : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex gap-1 justify-end flex-wrap">
                      {r.status === 'Pending' && (
                        <>
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Approved')}>
                            <CheckCircle2 size={11} /> Approve
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-500" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Rejected')}>
                            <XCircle size={11} /> Reject
                          </Button>
                        </>
                      )}
                      {r.status === 'Approved' && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Rejected')}>Revoke</Button>
                      )}
                      {r.status === 'Rejected' && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={updating === r.id} onClick={() => handleStatus(r.id, 'Approved')}>Approve</Button>
                      )}
                      {isAdmin && (
                        <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-destructive" onClick={() => setDeletingReg(r)}>
                          <Trash2 size={11} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AlertDialog open={!!deletingReg} onOpenChange={o => !o && setDeletingReg(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Remove &quot;{deletingReg?.fullName}&quot;?</AlertDialogTitle>
          <AlertDialogDescription>This will permanently delete this registration.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center">{icon}</div>
      <div><p className="text-xl font-bold text-foreground">{value}</p><p className="text-xs text-muted-foreground">{label}</p></div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = {
    'Pending': 'bg-amber-100 text-amber-700', 'Approved': 'bg-green-100 text-green-700',
    'Rejected': 'bg-red-100 text-red-600', 'Confirmed': 'bg-blue-100 text-blue-700',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c[status] ?? 'bg-muted text-muted-foreground'}`}>{status}</span>;
}

function PageSkeleton() {
  return <div className="container mx-auto px-4 py-8 max-w-5xl">{[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-xl mb-4" />)}</div>;
}
