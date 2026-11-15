import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminGetAllTeamOwners, adminUpdateTeamOwner, adminDeleteTeamOwner } from 'zitejs/api';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import type { AdminGetAllTeamOwnersOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Pencil, Crown, Trash2, RefreshCw } from 'lucide-react';

type Data = AdminGetAllTeamOwnersOutputType;
type Owner = Data['owners'][0];
const badge: Record<string, string> = { Approved: 'bg-green-100 text-green-700', Rejected: 'bg-red-100 text-red-700' };

export default function TeamOwnersAdminPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sport, setSport] = useState('all');
  const [editing, setEditing] = useState<Owner | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState<Owner | null>(null);

  const remove = async () => {
    if (!deleting) return;
    const o = deleting; setDeleting(null); setBusy(o.id);
    try { await adminDeleteTeamOwner({ id: o.id }); setData(d => d && { ...d, owners: d.owners.filter(x => x.id !== o.id) }); toast.success('Registration deleted'); }
    catch { toast.error('Failed to delete'); } finally { setBusy(null); }
  };

  const load = useCallback(() => adminGetAllTeamOwners({}).then(setData).catch(() => toast.error('Failed to load owners')), []);
  useEffect(() => { load(); }, [load]);

  const setOwnerStatus = async (o: Owner, s: 'Approved' | 'Rejected') => {
    setBusy(o.id);
    try { await adminUpdateTeamOwner({ id: o.id, status: s }); toast.success(`${o.name} ${s.toLowerCase()}`); await load(); }
    catch { toast.error('Failed'); } finally { setBusy(null); }
  };

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.owners ?? []).filter(o =>
      (sport === 'all' || o.sportName === sport) &&
      (status === 'all' || (status === 'Pending' ? !['Approved', 'Rejected'].includes(o.status) : o.status === status)) &&
      (!q || [o.name, o.phone, o.email, o.ownedTeam, o.tournamentName].some(v => v.toLowerCase().includes(q))));
  }, [data, search, status, sport]);
  const sports = useMemo(() => [...new Set((data?.owners ?? []).map(o => o.sportName).filter(Boolean))].sort(), [data]);

  if (!data) return <div className="space-y-2">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, phone, team, tournament…" className="h-9 w-72" />
        <Select value={sport} onValueChange={setSport}>
          <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sports</SelectItem>
            {sports.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['all', 'Pending', 'Approved', 'Rejected'].map(s => <SelectItem key={s} value={s}>{s === 'all' ? 'All statuses' : s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" className="h-9 gap-1.5" disabled={refreshing} onClick={async () => { setRefreshing(true); await load(); setRefreshing(false); toast.success('Refreshed'); }}>
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </Button>
        <span className="text-xs text-muted-foreground self-center ml-auto">{shown.length} of {data.owners.length} owners</span>
      </div>
      {shown.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-xl text-muted-foreground text-sm">No team owner registrations</div>
      ) : shown.map(o => (
        <div key={o.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex flex-wrap items-start gap-3">
            <Crown size={18} className="text-primary mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-semibold">{o.name || '—'}</p>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${badge[o.status] ?? 'bg-amber-100 text-amber-700'}`}>{badge[o.status] ? o.status : 'Pending'}</span>
              </div>
              <p className="text-xs text-muted-foreground">{[o.phone, o.email, o.sportName, o.tournamentName, o.submittedAt && new Date(o.submittedAt).toLocaleDateString()].filter(Boolean).join(' · ')}</p>
              <p className="text-xs mt-1">Team: <span className="font-medium">{o.ownedTeam || 'Not assigned'}</span></p>
            </div>
            <div className="flex gap-1 flex-wrap">
              {o.status !== 'Approved' && <Button size="sm" variant="outline" className="h-8 gap-1 text-green-600" disabled={busy === o.id} onClick={() => setOwnerStatus(o, 'Approved')}><CheckCircle2 size={13} /> Approve</Button>}
              {o.status !== 'Rejected' && <Button size="sm" variant="outline" className="h-8 gap-1 text-red-500" disabled={busy === o.id} onClick={() => setOwnerStatus(o, 'Rejected')}><XCircle size={13} /> Reject</Button>}
              <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setEditing(o)}><Pencil size={13} /> Edit</Button>
              <Button size="sm" variant="outline" className="h-8 gap-1 text-destructive" disabled={busy === o.id} onClick={() => setDeleting(o)}><Trash2 size={13} /> Delete</Button>
            </div>
          </div>
          {o.answers.length > 0 && (
            <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5 text-xs bg-muted/40 rounded-lg p-3">
              {o.answers.map(a => <div key={a.key} className="min-w-0"><dt className="text-muted-foreground">{a.label}</dt><dd className="font-medium break-words">{a.value || '—'}</dd></div>)}
            </dl>
          )}
        </div>
      ))}
      <AlertDialog open={!!deleting} onOpenChange={v => !v && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete owner registration?</AlertDialogTitle>
            <AlertDialogDescription>{deleting?.name || 'This owner'}'s registration{deleting?.tournamentName ? ` for ${deleting.tournamentName}` : ''} will be permanently removed and their spot freed up. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={remove}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {editing && <EditOwnerDialog owner={editing} teams={data.tournaments.find(t => t.id === editing.tournamentId)?.teams ?? []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

function EditOwnerDialog({ owner, teams, onClose, onSaved }: { owner: Owner; teams: string[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(owner.name);
  const [phone, setPhone] = useState(owner.phone);
  const [team, setTeam] = useState(owner.ownedTeam);
  const [answers, setAnswers] = useState(() => Object.fromEntries(owner.answers.map(a => [a.key, a.value])));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim() || !phone.trim()) { toast.error('Name and phone are required'); return; }
    setSaving(true);
    try {
      await adminUpdateTeamOwner({ id: owner.id, ownedTeam: team.trim(), tournamentId: owner.tournamentId || undefined, responses: { ...answers, fullName: name.trim(), phone: phone.trim() } });
      toast.success('Owner updated'); onSaved();
    } catch { toast.error('Failed to save'); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit team owner</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <L label="Name"><Input value={name} onChange={e => setName(e.target.value)} /></L>
          <L label="Phone"><Input value={phone} onChange={e => setPhone(e.target.value)} /></L>
          <L label="Team name">
            <Input value={team} onChange={e => setTeam(e.target.value)} list="owner-teams" placeholder="Type or pick a team" />
            <datalist id="owner-teams">{teams.map(t => <option key={t} value={t} />)}</datalist>
            <p className="text-[11px] text-muted-foreground mt-1">Use the exact team name from the tournament so players link up.</p>
          </L>
          {owner.answers.map(a => (
            <L key={a.key} label={a.label}><Input value={answers[a.key] ?? ''} onChange={e => setAnswers(p => ({ ...p, [a.key]: e.target.value }))} /></L>
          ))}
          <div className="flex gap-2 pt-1"><Button className="flex-1" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button><Button variant="outline" onClick={onClose}>Cancel</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="text-xs font-medium text-muted-foreground mb-1 block">{label}</label>{children}</div>;
}
