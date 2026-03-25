import { useState, useCallback } from 'react';
import {
  superAdminGetEligibleMembers, superAdminAddEligibleMember,
  superAdminImportEligibleMembers, superAdminDeleteEligibleMember,
} from 'zite-endpoints-sdk';
import type { SuperAdminGetEligibleMembersOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  Users, Plus, Download, RefreshCw, Search, Trash2, Upload,
  Trophy, CalendarDays, UserPlus, Gamepad2, Music, User,
} from 'lucide-react';

type EligibleMember = SuperAdminGetEligibleMembersOutputType['members'][0];
type EventOption = SuperAdminGetEligibleMembersOutputType['events'][0];
type TournamentOption = SuperAdminGetEligibleMembersOutputType['tournaments'][0];

const CATEGORY_CONFIG: Record<string, { icon: React.ReactNode; color: string }> = {
  Player: { icon: <Gamepad2 size={11} />, color: 'bg-blue-500/10 text-blue-700 border-blue-200' },
  'Event Performer': { icon: <Music size={11} />, color: 'bg-purple-500/10 text-purple-700 border-purple-200' },
  'Normal Member': { icon: <User size={11} />, color: 'bg-emerald-500/10 text-emerald-700 border-emerald-200' },
};

export default function EligibleMembersPanel() {
  const [data, setData] = useState<SuperAdminGetEligibleMembersOutputType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EligibleMember | null>(null);

  const fetchData = useCallback(async (filter: string) => {
    setLoading(true);
    try {
      const res = await superAdminGetEligibleMembers({ categoryFilter: filter as any });
      setData(res);
      setLoaded(true);
    } catch { toast.error('Failed to load members'); }
    finally { setLoading(false); }
  }, []);

  const refresh = () => fetchData(catFilter);
  const handleFilterChange = (val: string) => { setCatFilter(val); if (loaded) fetchData(val); };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await superAdminDeleteEligibleMember({ id: deleteTarget.id });
      toast.success(`${deleteTarget.name} removed`);
      setDeleteTarget(null);
      refresh();
    } catch { toast.error('Failed to delete'); }
  };

  if (!loaded) {
    return (
      <Card>
        <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Users size={24} className="text-primary" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Member List Console</p>
            <p className="text-sm text-muted-foreground mt-1">Manage lists of players, event performers, and members eligible for coupons.</p>
          </div>
          <Button onClick={() => fetchData(catFilter)} disabled={loading} className="gap-2">
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            {loading ? 'Loading…' : 'Load List'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const members = data?.members ?? [];
  const filtered = search.trim()
    ? members.filter(m => {
        const q = search.toLowerCase();
        return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.phone.includes(search);
      })
    : members;

  const playerCount = members.filter(m => m.category === 'Player').length;
  const performerCount = members.filter(m => m.category === 'Event Performer').length;
  const normalCount = members.filter(m => m.category === 'Normal Member').length;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat icon={<Users size={16} />} label="Total" value={members.length} color="bg-primary/10 text-primary" />
        <MiniStat icon={<Gamepad2 size={16} />} label="Players" value={playerCount} color="bg-blue-500/10 text-blue-600" />
        <MiniStat icon={<Music size={16} />} label="Performers" value={performerCount} color="bg-purple-500/10 text-purple-600" />
        <MiniStat icon={<User size={16} />} label="Members" value={normalCount} color="bg-emerald-500/10 text-emerald-600" />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={catFilter} onValueChange={handleFilterChange}>
          <SelectTrigger className="w-[160px] h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="Player">🎮 Players</SelectItem>
            <SelectItem value="Event Performer">🎵 Event Performers</SelectItem>
            <SelectItem value="Normal Member">👤 Normal Members</SelectItem>
          </SelectContent>
        </Select>
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <div className="flex gap-1.5 ml-auto">
          <Button size="sm" variant="outline" onClick={() => setShowImportDialog(true)} className="h-8 gap-1.5 text-xs">
            <Upload size={13} /> Import
          </Button>
          <Button size="sm" onClick={() => setShowAddDialog(true)} className="h-8 gap-1.5 text-xs">
            <Plus size={13} /> Add Member
          </Button>
          <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 gap-1.5 text-xs">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Name</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden sm:table-cell">Contact</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Category</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden md:table-cell">Source</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden lg:table-cell">Coupon</th>
                <th className="px-3 py-2.5 text-right font-semibold text-foreground text-xs uppercase tracking-wide w-16"></th>
              </tr>
            </thead>
            <tbody>
              {loading && filtered.length === 0 ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-t border-border"><td colSpan={6} className="px-3 py-2.5"><Skeleton className="h-5 w-full rounded" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-muted-foreground">No members found.</td></tr>
              ) : filtered.map((m, i) => {
                const cfg = CATEGORY_CONFIG[m.category] ?? CATEGORY_CONFIG['Normal Member'];
                return (
                  <tr key={m.id} className={`border-t border-border transition-colors hover:bg-muted/30 ${i % 2 !== 0 ? 'bg-muted/20' : ''}`}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-foreground text-sm truncate max-w-[180px]">{m.name || '—'}</p>
                    </td>
                    <td className="px-3 py-2.5 hidden sm:table-cell">
                      <p className="text-xs text-muted-foreground truncate max-w-[180px]">{m.email}</p>
                      {m.phone && <p className="text-[10px] text-muted-foreground">{m.phone}</p>}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${cfg.color}`}>
                        {cfg.icon} {m.category}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 hidden md:table-cell">
                      <p className="text-xs text-muted-foreground truncate max-w-[160px]">{m.source || 'Manual'}</p>
                      {m.eventOrTournament && <p className="text-[10px] text-muted-foreground truncate max-w-[160px]">{m.eventOrTournament}</p>}
                    </td>
                    <td className="px-3 py-2.5 hidden lg:table-cell">
                      {m.couponAssigned ? (
                        <Badge variant="outline" className="text-[10px]">{m.assignedCouponCode}</Badge>
                      ) : (
                        <span className="text-[10px] text-muted-foreground italic">None</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive/70 hover:text-destructive" onClick={() => setDeleteTarget(m)}>
                        <Trash2 size={13} />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Showing {filtered.length} of {members.length} member(s)</p>

      {/* Add Dialog */}
      {showAddDialog && <AddMemberDialog onClose={() => setShowAddDialog(false)} onAdded={refresh} />}

      {/* Import Dialog */}
      {showImportDialog && data && (
        <ImportMembersDialog
          events={data.events}
          tournaments={data.tournaments}
          onClose={() => setShowImportDialog(false)}
          onImported={refresh}
        />
      )}

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={open => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member?</AlertDialogTitle>
            <AlertDialogDescription>
              Remove <strong>{deleteTarget?.name}</strong> from the eligible list? This does not affect any assigned coupons.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ─── Add Member Dialog ─── */
function AddMemberDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<'Player' | 'Event Performer' | 'Normal Member'>('Normal Member');
  const [eventOrTournament, setEventOrTournament] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const res = await superAdminAddEligibleMember({
        name: name.trim(), email: email.trim(), phone: phone.trim(),
        category, eventOrTournament: eventOrTournament.trim(),
      });
      if (res.success) { toast.success(res.message); onClose(); onAdded(); }
      else { toast.error(res.message); }
    } catch (e: any) { toast.error(e?.message ?? 'Failed'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><UserPlus size={18} className="text-primary" /> Add Member</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Name *</label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Full name" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium mb-1 block">Email</label>
              <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Phone</label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91…" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Category *</label>
            <Select value={category} onValueChange={v => setCategory(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Player">🎮 Player</SelectItem>
                <SelectItem value="Event Performer">🎵 Event Performer</SelectItem>
                <SelectItem value="Normal Member">👤 Normal Member</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Event / Tournament (optional)</label>
            <Input value={eventOrTournament} onChange={e => setEventOrTournament(e.target.value)} placeholder="e.g. BBB Football Tournament" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            {saving ? <RefreshCw size={13} className="animate-spin" /> : <Plus size={13} />}
            {saving ? 'Adding…' : 'Add Member'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Import Dialog ─── */
function ImportMembersDialog({ events, tournaments, onClose, onImported }: {
  events: EventOption[]; tournaments: TournamentOption[];
  onClose: () => void; onImported: () => void;
}) {
  const [source, setSource] = useState<'tournament' | 'event' | 'members'>('tournament');
  const [sourceId, setSourceId] = useState('');
  const [category, setCategory] = useState<'Player' | 'Event Performer' | 'Normal Member'>('Player');
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    if ((source === 'tournament' || source === 'event') && !sourceId) {
      toast.error(`Please select a ${source}`);
      return;
    }
    setImporting(true);
    try {
      const res = await superAdminImportEligibleMembers({
        source, sourceId: sourceId || undefined, category,
      });
      toast.success(res.message);
      if (res.imported > 0) { onClose(); onImported(); }
    } catch (e: any) { toast.error(e?.message ?? 'Import failed'); }
    finally { setImporting(false); }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Upload size={18} className="text-primary" /> Import Members</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Import From</label>
            <Select value={source} onValueChange={v => { setSource(v as any); setSourceId(''); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tournament">🏆 Tournament Participants</SelectItem>
                <SelectItem value="event">📅 Event Registrations</SelectItem>
                <SelectItem value="members">👥 Approved BBB Members</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {source === 'tournament' && (
            <div>
              <label className="text-sm font-medium mb-1.5 block">Select Tournament</label>
              <Select value={sourceId} onValueChange={setSourceId}>
                <SelectTrigger><SelectValue placeholder="Choose tournament…" /></SelectTrigger>
                <SelectContent>
                  {tournaments.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {source === 'event' && (
            <div>
              <label className="text-sm font-medium mb-1.5 block">Select Event</label>
              <Select value={sourceId} onValueChange={setSourceId}>
                <SelectTrigger><SelectValue placeholder="Choose event…" /></SelectTrigger>
                <SelectContent>
                  {events.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <label className="text-sm font-medium mb-1.5 block">Add As</label>
            <Select value={category} onValueChange={v => setCategory(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Player">🎮 Player</SelectItem>
                <SelectItem value="Event Performer">🎵 Event Performer</SelectItem>
                <SelectItem value="Normal Member">👤 Normal Member</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="bg-muted/50 rounded-lg p-3 text-xs text-muted-foreground">
            {source === 'tournament' && '⚡ Imports all approved participants from the selected tournament.'}
            {source === 'event' && '⚡ Imports all confirmed/checked-in registrations from the selected event.'}
            {source === 'members' && '⚡ Imports all approved BBB community members.'}
            {' '}Duplicates (by email) are automatically skipped.
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleImport} disabled={importing} className="gap-1.5">
            {importing ? <RefreshCw size={13} className="animate-spin" /> : <Upload size={13} />}
            {importing ? 'Importing…' : 'Import'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
        <div>
          <p className="text-lg font-bold text-foreground leading-none">{value}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
