import TeamOwnerFormPicker from './TeamOwnerFormPicker';
import TeamOwnersTab from './TeamOwnersTab';
import { Crown } from 'lucide-react';
import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  getSports, getTournaments, adminSaveTournament, adminDeleteTournament,
  adminGetTournamentParticipants, adminUpdateParticipantStatus, adminDeleteParticipant,
  adminSaveTournamentTeam, adminDeleteTournamentTeam,
  adminSaveTournamentFixture, getTournamentDetails, exportTournamentParticipants,
} from 'zitejs/api';
import type { GetSportsOutputType, GetTournamentsOutputType, GetTournamentDetailsOutputType, AdminGetTournamentParticipantsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Skeleton } from '@project/components/ui/skeleton';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Users, Swords, Medal, CheckCircle2, XCircle, Trophy, Image, ExternalLink, Download, Search, RefreshCw, ChevronDown, ChevronUp, MapPin, Calendar, Archive } from 'lucide-react';
import { adminArchivePastEvents } from 'zitejs/api';
import ParticipantResponsesCell from './ParticipantResponsesCell';
import { useTournamentFields } from './CustomFieldInputs';

type Sport = GetSportsOutputType['sports'][0];
type Tournament = GetTournamentsOutputType['tournaments'][0];
type Participant = AdminGetTournamentParticipantsOutputType['participants'][0];
type Team = GetTournamentDetailsOutputType['teams'][0];
type Fixture = GetTournamentDetailsOutputType['fixtures'][0];

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const STATUSES = ['Draft','Registration Open','Registration Closed','In Progress','Completed'];

export default function TournamentsManagerPanel({ isAdmin = false }: { isAdmin?: boolean }) {
  const [sports, setSports] = useState<Sport[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Tournament | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Tournament | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(String(currentYear));

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [s, t] = await Promise.all([getSports({}), getTournaments({ includeAll: true })]);
      setSports(s.sports);
      setTournaments(t.tournaments);
    } catch { toast.error('Failed to load'); }
    finally { if (!silent) setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Derive available years from tournaments
  const availableYears = useMemo(() => {
    const years = new Set(tournaments.map(t => t.year));
    years.add(currentYear);
    return Array.from(years).sort((a, b) => b - a);
  }, [tournaments, currentYear]);

  // Filter tournaments by selected year
  const filtered = useMemo(() =>
    tournaments.filter(t => t.year === Number(selectedYear)),
    [tournaments, selectedYear]
  );

  // Sports that have tournaments in this month/year
  const activeSportIds = useMemo(() => {
    const ids = new Set(filtered.map(t => t.sportId));
    return sports.filter(s => ids.has(s.id));
  }, [filtered, sports]);

  const [selectedSport, setSelectedSport] = useState('');

  // Auto-select first sport when filters change
  useEffect(() => {
    if (activeSportIds.length > 0 && !activeSportIds.find(s => s.id === selectedSport)) {
      setSelectedSport(activeSportIds[0].id);
    } else if (activeSportIds.length === 0) {
      setSelectedSport('');
    }
  }, [activeSportIds, selectedSport]);

  const sportTournaments = useMemo(() =>
    filtered.filter(t => t.sportId === selectedSport),
    [filtered, selectedSport]
  );

  const handleDelete = async () => {
    if (!deleting) return;
    try { await adminDeleteTournament({ id: deleting.id }); toast.success('Tournament deleted'); load(); }
    catch { toast.error('Failed'); }
    setDeleting(null);
  };

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;

  return (
    <div className="space-y-5">
      {/* Filters Row */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Year</label>
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-[110px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {availableYears.map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1" />
        <Button size="sm" onClick={() => setEditing('new')} className="gap-1.5">
          <Plus size={14} /> Create Tournament
        </Button>
      </div>

      {/* Sport Tabs */}
      {activeSportIds.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border rounded-xl text-muted-foreground">
          <Trophy size={36} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No tournaments in {selectedYear}.</p>
          <p className="text-xs mt-1">Click &quot;Create Tournament&quot; to add one.</p>
        </div>
      ) : (
        <Tabs value={selectedSport} onValueChange={setSelectedSport}>
          <TabsList className="flex-wrap h-auto gap-1 mb-4">
            {activeSportIds.map(s => {
              const count = filtered.filter(t => t.sportId === s.id).length;
              return (
                <TabsTrigger key={s.id} value={s.id} className="gap-1.5">
                  {s.emoji} {s.sportName}
                  <span className="ml-1 text-[10px] bg-muted px-1.5 py-0.5 rounded-full">{count}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          {activeSportIds.map(s => (
            <TabsContent key={s.id} value={s.id}>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">{s.emoji} {s.sportName} tournaments</p>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={refreshing} onClick={async () => { setRefreshing(true); await load(true); setRefreshing(false); toast.success(`${s.sportName} refreshed`); }}>
                    <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh {s.sportName}
                  </Button>
                </div>
                {filtered.filter(t => t.sportId === s.id).map(t => (
                  <TournamentCard
                    key={t.id}
                    tournament={t}
                    sports={sports}
                    isAdmin={isAdmin}
                    onEdit={() => setEditing(t)}
                    onDelete={() => setDeleting(t)}
                    onRefresh={() => load(true)}
                  />
                ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      )}

      {editing !== null && (
        <TournamentFormDialog
          initial={editing === 'new' ? undefined : editing}
          sports={sports}
          onSave={() => { setEditing(null); load(); }}
          onClose={() => setEditing(null)}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &quot;{deleting?.tournamentName}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>All associated teams, fixtures, and participants will be permanently removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Tournament Card (expandable inline) ──────────────────────────
function TournamentCard({ tournament: t, sports, isAdmin, onEdit, onDelete, onRefresh }: {
  tournament: Tournament; sports: Sport[]; isAdmin: boolean;
  onEdit: () => void; onDelete: () => void; onRefresh: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  // Team registrations are always shown as teams, never as participants
  const players = participants.filter(p => p.registrationType !== 'Team');
  const teamRegs = participants.filter(p => p.registrationType === 'Team' && p.status !== 'Approved');
  const pendingTeamRegs = teamRegs.filter(p => p.status === 'Pending').length;
  const [details, setDetails] = useState<GetTournamentDetailsOutputType | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState('fixtures');

  const loadDetails = useCallback(async () => {
    setLoadingDetails(true);
    try {
      const [p, d] = await Promise.all([
        adminGetTournamentParticipants({ tournamentId: t.id }),
        getTournamentDetails({ tournamentId: t.id }),
      ]);
      setParticipants(p.participants);
      setDetails(d);
      setLoaded(true);
    } catch { toast.error('Failed to load details'); }
    finally { setLoadingDetails(false); }
  }, [t.id]);

  const refreshFixturesOnly = useCallback(async () => {
    try {
      const d = await getTournamentDetails({ tournamentId: t.id });
      setDetails(d);
    } catch { toast.error('Failed to refresh fixtures'); }
  }, [t.id]);

  const handleToggle = () => {
    if (!expanded && !loaded) loadDetails();
    setExpanded(prev => !prev);
  };

  const handleRefresh = () => {
    loadDetails();
  };

  const handleRefreshWithParent = () => {
    loadDetails();
    onRefresh();
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Header — always visible */}
      <button
        onClick={handleToggle}
        className="w-full flex items-center gap-4 p-4 text-left hover:bg-muted/30 transition-colors"
      >
        <span className="text-2xl shrink-0">{t.sportEmoji}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-foreground">{t.tournamentName}</p>
            <StatusBadge status={t.status} />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-muted-foreground">
            {t.venue && <span className="flex items-center gap-1"><MapPin size={10} /> {t.venue}</span>}
            {t.startDate && <span className="flex items-center gap-1"><Calendar size={10} /> {t.startDate}{t.endDate ? ` – ${t.endDate}` : ''}</span>}
            <span className="flex items-center gap-1"><Users size={10} /> {t.participantCount}{t.maxParticipants > 0 ? `/${t.maxParticipants}` : ''} players</span>
            <span className="flex items-center gap-1"><Medal size={10} /> {t.teamCount} teams</span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
          <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit" onClick={onEdit}><Pencil size={14} /></Button>
          {isAdmin && (
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary" title="Archive to History"
              onClick={async () => {
                try {
                  const res = await adminArchivePastEvents({ tournamentId: t.id });
                  toast.success(`Archived "${res.title}" with ${res.registrationsArchived} registrations`);
                  onRefresh();
                } catch (e: any) { toast.error(e.message || 'Archive failed'); }
              }}
            ><Archive size={14} /></Button>
          )}
          {isAdmin && <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete" onClick={onDelete}><Trash2 size={14} /></Button>}
        </div>
        <div className="shrink-0 text-muted-foreground">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-border px-4 pb-4 pt-3">
          {loadingDetails ? (
            <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
          ) : !loaded ? (
            <div className="text-center py-6 text-muted-foreground text-sm">Loading…</div>
          ) : (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="mb-3">
                <TabsTrigger value="fixtures" className="gap-1.5 text-xs"><Swords size={12} /> Fixtures ({details?.fixtures.length ?? 0})</TabsTrigger>
                <TabsTrigger value="teams" className="gap-1.5 text-xs"><Medal size={12} /> Teams ({details?.teams.length ?? 0}{pendingTeamRegs ? ` · ${pendingTeamRegs} pending` : ''})</TabsTrigger>
                <TabsTrigger value="participants" className="gap-1.5 text-xs"><Users size={12} /> Participants ({players.length})</TabsTrigger>
                {t.teamOwnerFormId && <TabsTrigger value="owners" className="gap-1.5 text-xs"><Crown size={12} /> Team Owners ({t.ownerSpotsFilled})</TabsTrigger>}
              </TabsList>
              {t.teamOwnerFormId && (
                <TabsContent value="owners">
                  <TeamOwnersTab tournamentId={t.id} teams={details?.teams ?? []} spots={t.ownerSpotsTotal} />
                </TabsContent>
              )}
              <TabsContent value="fixtures">
                <FixturesTab fixtures={details?.fixtures ?? []} teams={details?.teams ?? []} tournamentId={t.id} onRefresh={refreshFixturesOnly} />
              </TabsContent>
              <TabsContent value="teams">
                <TeamRegistrationsPanel registrations={teamRegs} onRefresh={handleRefreshWithParent} />
                <TeamsTab teams={details?.teams ?? []} tournamentId={t.id} participants={players.filter(p => p.status === 'Approved')} onRefresh={handleRefresh} />
              </TabsContent>
              <TabsContent value="participants">
                <ParticipantsTab participants={players} tournamentId={t.id} isAdmin={isAdmin} onRefresh={handleRefreshWithParent} />
              </TabsContent>
            </Tabs>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    'Draft': 'bg-muted text-muted-foreground',
    'Registration Open': 'bg-green-100 text-green-700',
    'Registration Closed': 'bg-orange-100 text-orange-700',
    'In Progress': 'bg-blue-100 text-blue-700',
    'Completed': 'bg-muted text-muted-foreground',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[status] ?? 'bg-muted text-muted-foreground'}`}>{status}</span>;
}

// ─── Tournament Form ──────────────────────────────────────────────
function TournamentFormDialog({ initial, sports, onSave, onClose }: { initial?: Tournament; sports: Sport[]; onSave: () => void; onClose: () => void }) {
  const [form, setForm] = useState({
    tournamentName: initial?.tournamentName ?? '',
    sportId: initial?.sportId ?? (sports[0]?.id ?? ''),
    year: initial?.year ?? new Date().getFullYear(),
    month: initial?.month ?? MONTHS[new Date().getMonth()],
    status: initial?.status ?? 'Draft',
    description: initial?.description ?? '',
    maxParticipants: initial?.maxParticipants ?? 0,
    maxTeams: initial?.maxTeams ?? 0,
    individualFee: initial?.individualFee ?? 0,
    teamFee: initial?.teamFee ?? 0,
    openToPublic: initial?.openToPublic ?? false,
    openToPublicTeams: initial?.openToPublicTeams ?? false,
    publicIndividualFee: initial?.publicIndividualFee ?? 0,
    publicTeamFee: initial?.publicTeamFee ?? 0,
    teamOwnerFormId: initial?.teamOwnerFormId ?? '',
    venue: initial?.venue ?? '',
    startDate: initial?.startDate ?? '',
    endDate: initial?.endDate ?? '',
  });
  const [saving, setSaving] = useState(false);

  const handle = async () => {
    if (!form.tournamentName.trim()) { toast.error('Tournament name is required'); return; }
    setSaving(true);
    try {
      await adminSaveTournament({ id: initial?.id, ...form });
      toast.success(initial ? 'Tournament updated!' : 'Tournament created!');
      onSave();
    } catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const up = (k: string, v: unknown) => setForm(p => ({ ...p, [k]: v }));

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? 'Edit Tournament' : 'Create Tournament'}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Field label="Tournament Name *"><Input value={form.tournamentName} onChange={e => up('tournamentName', e.target.value)} /></Field>
          <Field label="Sport *">
            <Select value={form.sportId} onValueChange={v => up('sportId', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{sports.map(s => <SelectItem key={s.id} value={s.id}>{s.emoji} {s.sportName}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Year"><Input type="number" value={form.year} onChange={e => up('year', Number(e.target.value))} /></Field>
            <Field label="Month">
              <Select value={form.month} onValueChange={v => up('month', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          </div>
          <Field label="Status">
            <Select value={form.status} onValueChange={v => up('status', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Description"><Textarea value={form.description} onChange={e => up('description', e.target.value)} rows={2} className="resize-none" /></Field>
          <div className="rounded-lg border border-border p-3 space-y-3">
            <p className="text-xs font-semibold text-foreground">Registration Fees &amp; Slots</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Individual Fee (₹)"><Input type="number" min={0} value={form.individualFee} onChange={e => up('individualFee', Number(e.target.value))} /></Field>
              <Field label="Team Fee (₹, 0 = no team entry)"><Input type="number" min={0} value={form.teamFee} onChange={e => up('teamFee', Number(e.target.value))} /></Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Max Individuals (0 = unlimited)"><Input type="number" min={0} value={form.maxParticipants} onChange={e => up('maxParticipants', Number(e.target.value))} /></Field>
              <Field label="Max Teams (0 = unlimited)"><Input type="number" min={0} value={form.maxTeams} onChange={e => up('maxTeams', Number(e.target.value))} /></Field>
            </div>
          </div>
          <div className="rounded-lg border border-border p-3 space-y-3">
            <p className="text-xs font-semibold text-foreground">Non-member (public) registration</p>
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" checked={form.openToPublic} onChange={e => up('openToPublic', e.target.checked)} />
              <span>
                <span className="text-sm font-semibold text-foreground block">Public player registration</span>
                <span className="text-[11px] text-muted-foreground">Non-members can register as individual players.</span>
              </span>
            </label>
            {form.openToPublic && <Field label="Public Player Fee (₹, 0 = same as member fee)"><Input type="number" min={0} value={form.publicIndividualFee} onChange={e => up('publicIndividualFee', Number(e.target.value))} /></Field>}
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" checked={form.openToPublicTeams} onChange={e => up('openToPublicTeams', e.target.checked)} />
              <span>
                <span className="text-sm font-semibold text-foreground block">Public team registration</span>
                <span className="text-[11px] text-muted-foreground">Non-members can register a full team (needs a team fee).</span>
              </span>
            </label>
            {form.openToPublicTeams && <Field label="Public Team Fee (₹, 0 = same as member fee)"><Input type="number" min={0} value={form.publicTeamFee} onChange={e => up('publicTeamFee', Number(e.target.value))} /></Field>}
          </div>
          <TeamOwnerFormPicker value={form.teamOwnerFormId} onChange={v => up('teamOwnerFormId', v)} />
          <Field label="Venue"><Input value={form.venue} onChange={e => up('venue', e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date"><Input type="date" value={form.startDate} onChange={e => up('startDate', e.target.value)} /></Field>
            <Field label="End Date"><Input type="date" value={form.endDate} onChange={e => up('endDate', e.target.value)} /></Field>
          </div>
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" onClick={handle} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="text-xs font-medium text-muted-foreground mb-1 block">{label}</label>{children}</div>;
}

// ─── Participants Tab ─────────────────────────────────────────────
function ParticipantsTab({ participants, tournamentId, isAdmin, onRefresh }: { participants: Participant[]; tournamentId: string; isAdmin: boolean; onRefresh: () => void }) {
  const [updating, setUpdating] = useState<string | null>(null);
  const [deletingParticipant, setDeletingParticipant] = useState<Participant | null>(null);
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const customFields = useTournamentFields();

  const handleStatus = async (id: string, status: 'Approved' | 'Rejected') => {
    setUpdating(id);
    try { await adminUpdateParticipantStatus({ id, status }); toast.success(`Participant ${status.toLowerCase()}`); onRefresh(); }
    catch { toast.error('Failed'); }
    finally { setUpdating(null); }
  };

  const handleDeleteParticipant = async () => {
    if (!deletingParticipant) return;
    try { await adminDeleteParticipant({ id: deletingParticipant.id }); toast.success('Participant removed'); onRefresh(); }
    catch { toast.error('Failed to delete'); }
    setDeletingParticipant(null);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await exportTournamentParticipants({ tournamentId });
      const blob = new Blob([result.csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${result.tournamentName.replace(/[^a-zA-Z0-9]/g, '_')}_participants.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch { toast.error('Export failed'); }
    finally { setExporting(false); }
  };

  const filtered = participants.filter(p => {
    if (!search) return true;
    const q = search.toLowerCase();
    return p.memberName.toLowerCase().includes(q) || p.phone.includes(q) || (p as any).playingPosition?.toLowerCase().includes(q);
  });

  const pendingCount = participants.filter(p => p.status === 'Pending').length;
  const approvedCount = participants.filter(p => p.status === 'Approved').length;

  return (
    <>
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <div className="flex items-center gap-3 text-xs">
        <span className="px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-medium">Total: {participants.length}</span>
        {pendingCount > 0 && <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-medium">Pending: {pendingCount}</span>}
        <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-700 font-medium">Approved: {approvedCount}</span>
      </div>
      <div className="flex-1" />
      <div className="relative w-48">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search participants…"
          className="flex h-8 w-full rounded-md border border-input bg-transparent pl-8 pr-3 py-1 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
      </div>
      <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={onRefresh}>
        <RefreshCw size={13} /> Refresh
      </Button>
      <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={handleExport} disabled={exporting || participants.length === 0}>
        <Download size={13} /> {exporting ? 'Exporting…' : 'Export CSV'}
      </Button>
    </div>

    {participants.length === 0 ? (
      <div className="text-center py-10 text-muted-foreground border border-dashed rounded-xl">No participants registered yet</div>
    ) : (
    <div className="rounded-xl border border-border overflow-x-auto bg-card">
      <table className="w-full text-sm">
        <thead className="bg-muted/60">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Name</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Phone</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Position</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Level</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Details</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Team</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Status</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Entry Pass</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-foreground">Payment</th>
            <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-foreground">Actions</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map(p => (
            <tr key={p.id} className="border-t border-border hover:bg-muted/30 transition-colors">
              <td className="px-4 py-3">
                <p className="font-medium">{p.memberName}</p>
                <p className="text-xs text-muted-foreground">{p.memberEmail}</p>
                {p.registrationType === 'Team' && (
                  <details className="mt-1">
                    <summary className="text-xs cursor-pointer text-primary font-medium">
                      👥 Team: {p.teamName} ({p.teamPlayers.length} players){p.isGuest ? ' · Non-member' : ''}
                    </summary>
                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      {p.teamPlayers.map((pl, i) => (
                        <li key={i}>{i + 1}. {pl.name} · {pl.phone || '—'} · {pl.position || '—'} · {pl.level || '—'}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </td>
              <td className="px-4 py-3 text-muted-foreground text-xs">{p.phone || '—'}</td>
              <td className="px-4 py-3">
                {(p as any).playingPosition ? (
                  <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">{(p as any).playingPosition}</span>
                ) : <span className="text-xs text-muted-foreground">—</span>}
              </td>
              <td className="px-4 py-3">
                {(p as any).level ? (
                  <span className="text-xs font-medium bg-accent/20 text-accent-foreground px-2 py-0.5 rounded-full">{(p as any).level}</span>
                ) : <span className="text-xs text-muted-foreground">—</span>}
              </td>
              <td className="px-4 py-3">
                <ParticipantResponsesCell participantId={p.id} name={p.memberName} fields={customFields} responses={p.customResponses} onSaved={onRefresh} />
              </td>
              <td className="px-4 py-3">
                {p.assignedTeam ? (
                  <span className="text-xs font-medium bg-primary/10 text-primary px-2 py-0.5 rounded-full">{p.assignedTeam}</span>
                ) : <span className="text-xs text-muted-foreground">—</span>}
              </td>
              <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
              <td className="px-4 py-3 font-mono text-xs">{p.entryPassId || '—'}</td>
              <td className="px-4 py-3">
                {p.paymentScreenshotUrl ? (
                  <a href={p.paymentScreenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                    <Image size={12} /> View <ExternalLink size={10} />
                  </a>
                ) : <span className="text-xs text-muted-foreground">—</span>}
              </td>
              <td className="px-4 py-3 text-right">
                <div className="flex gap-1 justify-end flex-wrap">
                  {p.status === 'Pending' && (
                    <>
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600" disabled={updating === p.id} onClick={() => handleStatus(p.id, 'Approved')}>
                        <CheckCircle2 size={11} /> Approve
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-500" disabled={updating === p.id} onClick={() => handleStatus(p.id, 'Rejected')}>
                        <XCircle size={11} /> Reject
                      </Button>
                    </>
                  )}
                  {p.status === 'Approved' && (
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={updating === p.id} onClick={() => handleStatus(p.id, 'Rejected')}>
                      Revoke
                    </Button>
                  )}
                  {p.status === 'Rejected' && isAdmin && (
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" disabled={updating === p.id} onClick={() => handleStatus(p.id, 'Approved')}>
                      Approve
                    </Button>
                  )}
                  {isAdmin && (
                    <Button size="sm" variant="ghost" className="h-7 text-xs gap-1 text-destructive" disabled={updating === p.id} onClick={() => setDeletingParticipant(p)}>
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
    <AlertDialog open={!!deletingParticipant} onOpenChange={o => !o && setDeletingParticipant(null)}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Remove &quot;{deletingParticipant?.memberName}&quot;?</AlertDialogTitle><AlertDialogDescription>This will permanently delete this participant&apos;s registration.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDeleteParticipant} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}

// ─── Team Registrations (pending / rejected) ──────────────────────
function TeamRegistrationsPanel({ registrations, onRefresh }: { registrations: Participant[]; onRefresh: () => void }) {
  const [updating, setUpdating] = useState<string | null>(null);
  if (registrations.length === 0) return null;
  const act = async (id: string, status: 'Approved' | 'Rejected') => {
    setUpdating(id);
    try { await adminUpdateParticipantStatus({ id, status }); toast.success(status === 'Approved' ? 'Team approved and added to Teams' : 'Team registration rejected'); onRefresh(); }
    catch { toast.error('Failed'); }
    finally { setUpdating(null); }
  };
  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-foreground">Team registrations awaiting review</p>
      {registrations.map(p => (
        <div key={p.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-card border border-border p-3">
          <details className="min-w-0 flex-1">
            <summary className="cursor-pointer text-sm font-medium">
              👥 {p.teamName || 'Unnamed team'} <span className="text-xs text-muted-foreground font-normal">· {p.teamPlayers.length} players · Captain {p.memberName} · {p.phone}{p.isGuest ? ' · Non-member' : ''}</span>
            </summary>
            <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              {p.teamPlayers.map((pl, i) => <li key={i}>{i + 1}. {pl.name} · {pl.phone || '—'} · {pl.position || '—'} · {pl.level || '—'}</li>)}
            </ul>
          </details>
          <div className="flex items-center gap-1.5">
            <StatusBadge status={p.status} />
            {p.paymentScreenshotUrl && <a href={p.paymentScreenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Image size={12} /> Payment</a>}
            <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600" disabled={updating === p.id} onClick={() => act(p.id, 'Approved')}><CheckCircle2 size={11} /> Approve</Button>
            {p.status === 'Pending' && <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-500" disabled={updating === p.id} onClick={() => act(p.id, 'Rejected')}><XCircle size={11} /> Reject</Button>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Teams Tab ────────────────────────────────────────────────────
function TeamsTab({ teams, tournamentId, participants, onRefresh }: { teams: Team[]; tournamentId: string; participants: Participant[]; onRefresh: () => void }) {
  const [editing, setEditing] = useState<Team | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Team | null>(null);
  const [form, setForm] = useState({ teamName: '', selectedPlayerIds: [] as string[], captain: '', wins: 0, draws: 0, losses: 0, points: 0, goalsFor: 0, goalsAgainst: 0, group: '' });
  const [saving, setSaving] = useState(false);
  const [playerSearch, setPlayerSearch] = useState('');
  const [owners, setOwners] = useState<{ name: string; ownedTeam: string }[]>([]);

  useEffect(() => {
    import('zitejs/api').then(({ adminGetTeamOwners }) =>
      adminGetTeamOwners({ tournamentId }).then(r => setOwners(r.owners)).catch(() => setOwners([])));
  }, [tournamentId, teams]);

  const ownersOf = (team: Team) => owners.filter(o => {
    const v = (o.ownedTeam ?? '').trim().toLowerCase();
    return v && (v === team.id.toLowerCase() || v === team.teamName.trim().toLowerCase());
  }).map(o => o.name).filter(Boolean);
  const editingTeam = editing && editing !== 'new' ? (editing as Team) : null;
  const linkedOwners = editingTeam ? ownersOf(editingTeam) : [];

  const assignedToOtherTeams = new Set<string>();
  teams.forEach(t => {
    if (editing !== 'new' && editing && t.id === (editing as Team).id) return;
    const names = t.playerNames.split(',').map(n => n.trim().toLowerCase()).filter(Boolean);
    participants.forEach(p => {
      if (names.includes((p.memberName ?? '').toLowerCase())) assignedToOtherTeams.add(p.id);
    });
  });

  const openEdit = (t: Team | 'new') => {
    setEditing(t);
    setPlayerSearch('');
    if (t === 'new') {
      setForm({ teamName: '', selectedPlayerIds: [], captain: '', wins: 0, draws: 0, losses: 0, points: 0, goalsFor: 0, goalsAgainst: 0, group: '' });
    } else {
      const existingNames = t.playerNames.split(',').map(n => n.trim().toLowerCase()).filter(Boolean);
      const matchedIds = participants.filter(p => existingNames.includes((p.memberName ?? '').toLowerCase())).map(p => p.id);
      setForm({ teamName: t.teamName, selectedPlayerIds: matchedIds, captain: t.captain, wins: t.wins, draws: (t as any).draws ?? 0, losses: t.losses, points: t.points, goalsFor: (t as any).goalsFor ?? 0, goalsAgainst: (t as any).goalsAgainst ?? 0, group: t.group ?? '' });
    }
  };

  const togglePlayer = (id: string) => {
    setForm(p => ({
      ...p,
      selectedPlayerIds: p.selectedPlayerIds.includes(id) ? p.selectedPlayerIds.filter(pid => pid !== id) : [...p.selectedPlayerIds, id],
    }));
  };

  const selectedParticipants = participants.filter(p => form.selectedPlayerIds.includes(p.id));
  const playerNames = selectedParticipants.map(p => p.memberName).join(', ');

  const handleSave = async () => {
    if (!form.teamName.trim()) { toast.error('Team name required'); return; }
    if (form.selectedPlayerIds.length === 0) { toast.error('Select at least one player'); return; }
    setSaving(true);
    try {
      await adminSaveTournamentTeam({
        id: editing !== 'new' ? (editing as Team).id : undefined,
        tournamentId, teamName: form.teamName, playerNames, captain: form.captain,
        wins: form.wins, draws: form.draws, losses: form.losses, points: form.wins * 3 + form.draws, goalsFor: form.goalsFor, goalsAgainst: form.goalsAgainst, group: form.group || undefined,
      });
      toast.success('Team saved'); setEditing(null); onRefresh();
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try { await adminDeleteTournamentTeam({ id: deleting.id }); toast.success('Deleted'); onRefresh(); } catch { toast.error('Failed'); }
    setDeleting(null);
  };

  const filteredParticipants = participants.filter(p => {
    if (!playerSearch) return true;
    const q = playerSearch.toLowerCase();
    return (p.memberName ?? '').toLowerCase().includes(q) || (p.phone ?? '').includes(q);
  });

  return (
    <div>
      <div className="flex justify-end mb-3">
        <Button size="sm" onClick={() => openEdit('new')}><Plus size={14} className="mr-1" /> Add Team</Button>
      </div>
      {teams.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border border-dashed rounded-xl">No teams yet</div>
      ) : (
        <div className="space-y-2">
          {teams.map(t => (
            <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Medal size={16} className="text-primary" /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{t.teamName}</p>
                  {t.group && <span className="text-[10px] font-medium bg-accent/20 text-accent-foreground px-1.5 py-0.5 rounded-full">{t.group}</span>}
                </div>
                {(() => { const os = ownersOf(t); return (
                  <p className="flex items-center gap-1 text-xs font-medium text-amber-700 mt-0.5">
                    <Crown size={12} className="shrink-0" />
                    <span className="truncate">{os.length ? os.join(', ') : <span className="text-muted-foreground font-normal">No owner linked</span>}</span>
                  </p>
                ); })()}
                <p className="text-xs text-muted-foreground">Captain: {t.captain || '—'} · W:{t.wins} D:{(t as any).draws ?? 0} L:{t.losses} GF:{(t as any).goalsFor ?? 0} GA:{(t as any).goalsAgainst ?? 0} Pts:{t.points}</p>
                {t.playerNames && (
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {t.playerNames.split(',').map((name, i) => (
                      <span key={i} className="text-xs bg-muted px-2 py-0.5 rounded-full text-foreground">{name.trim()}</span>
                    ))}
                  </div>
                )}
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(t)}><Pencil size={12} /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(t)}><Trash2 size={12} /></Button>
            </div>
          ))}
        </div>
      )}

      {editing !== null && (
        <Dialog open onOpenChange={o => !o && setEditing(null)}>
          <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editing === 'new' ? 'Add Team' : 'Edit Team'}</DialogTitle>
              {editingTeam && (
                <div className="flex items-center gap-2 mt-2 rounded-lg bg-amber-500/10 border border-amber-500/30 px-3 py-2">
                  <Crown size={16} className="text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Team Owner{linkedOwners.length > 1 ? 's' : ''}</p>
                    <p className="font-semibold text-foreground truncate">{linkedOwners.length ? linkedOwners.join(', ') : 'No owner linked'}</p>
                  </div>
                </div>
              )}
            </DialogHeader>
            <div className="space-y-4">
              <Field label="Team Name *"><Input value={form.teamName} onChange={e => setForm(p => ({ ...p, teamName: e.target.value }))} /></Field>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Select Players from Approved Participants *</label>
                {selectedParticipants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {selectedParticipants.map(p => (
                      <span key={p.id} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary font-medium px-2 py-1 rounded-full">
                        {p.memberName}
                        <button type="button" onClick={() => togglePlayer(p.id)} className="hover:text-destructive transition-colors"><XCircle size={12} /></button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="relative mb-2">
                  <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input type="text" value={playerSearch} onChange={e => setPlayerSearch(e.target.value)} placeholder="Search by name or phone…"
                    className="flex h-8 w-full rounded-md border border-input bg-transparent pl-8 pr-3 py-1 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                </div>
                <div className="border border-border rounded-lg max-h-48 overflow-y-auto">
                  {participants.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No approved participants yet.</p>
                  ) : filteredParticipants.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-4">No matching participants</p>
                  ) : (
                    filteredParticipants.map(p => {
                      const isSelected = form.selectedPlayerIds.includes(p.id);
                      const isInOtherTeam = assignedToOtherTeams.has(p.id);
                      return (
                        <button key={p.id} type="button" disabled={isInOtherTeam && !isSelected} onClick={() => togglePlayer(p.id)}
                          className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm border-b border-border last:border-b-0 transition-colors
                            ${isSelected ? 'bg-primary/5' : 'hover:bg-muted/50'}
                            ${isInOtherTeam && !isSelected ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}>
                          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-primary border-primary' : 'border-border'}`}>
                            {isSelected && <CheckCircle2 size={10} className="text-primary-foreground" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-xs truncate">{p.memberName}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {p.phone || 'No phone'}
                              {(p as any).playingPosition ? ` · ${(p as any).playingPosition}` : ''}
                              {isInOtherTeam && !isSelected ? ' · Already in another team' : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground mt-1">{form.selectedPlayerIds.length} player{form.selectedPlayerIds.length !== 1 ? 's' : ''} selected</p>
              </div>
              <Field label="Captain">
                {selectedParticipants.length > 0 ? (
                  <Select value={form.captain} onValueChange={v => setForm(p => ({ ...p, captain: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select captain" /></SelectTrigger>
                    <SelectContent>
                      {selectedParticipants.map(p => <SelectItem key={p.id} value={p.memberName}>{p.memberName}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-xs text-muted-foreground border border-dashed border-border rounded-md px-3 py-2">Select players first</p>
                )}
              </Field>
              <Field label="Group">
                <Select value={form.group || 'none'} onValueChange={v => setForm(p => ({ ...p, group: v === 'none' ? '' : v }))}>
                  <SelectTrigger><SelectValue placeholder="No group" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Group</SelectItem>
                    <SelectItem value="Group A">Group A</SelectItem>
                    <SelectItem value="Group B">Group B</SelectItem>
                    <SelectItem value="Group C">Group C</SelectItem>
                    <SelectItem value="Group D">Group D</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Wins"><Input type="number" value={form.wins} onChange={e => setForm(p => ({ ...p, wins: Number(e.target.value) }))} /></Field>
                <Field label="Draws"><Input type="number" value={form.draws} onChange={e => setForm(p => ({ ...p, draws: Number(e.target.value) }))} /></Field>
                <Field label="Losses"><Input type="number" value={form.losses} onChange={e => setForm(p => ({ ...p, losses: Number(e.target.value) }))} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Goals For"><Input type="number" value={form.goalsFor} onChange={e => setForm(p => ({ ...p, goalsFor: Number(e.target.value) }))} /></Field>
                <Field label="Goals Against"><Input type="number" value={form.goalsAgainst} onChange={e => setForm(p => ({ ...p, goalsAgainst: Number(e.target.value) }))} /></Field>
              </div>
              <div className="rounded-md bg-muted/50 px-3 py-2">
                <p className="text-xs text-muted-foreground">Points: <span className="font-bold text-foreground">{form.wins * 3 + form.draws}</span> <span className="text-[10px]">(W×3 + D×1)</span></p>
              </div>
              <div className="flex gap-2"><Button className="flex-1" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog open={!!deleting} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete team?</AlertDialogTitle></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Fixtures Tab — inline score editing ──────────────────────────
function FixturesTab({ fixtures, teams, tournamentId, onRefresh }: { fixtures: Fixture[]; teams: Team[]; tournamentId: string; onRefresh: () => void }) {
  const [editing, setEditing] = useState<Fixture | null | 'new'>(null);
  const [form, setForm] = useState({ matchTitle: '', teamA: '', teamB: '', matchDate: '', venue: '', scoreA: '', scoreB: '', status: 'Upcoming', result: '', matchNumber: 0 });
  const [saving, setSaving] = useState(false);

  // Inline score editing state
  const [inlineEdits, setInlineEdits] = useState<Record<string, { scoreA: string; scoreB: string; result: string; status: string }>>({});
  const [savingInline, setSavingInline] = useState<string | null>(null);
  const [changingStatus, setChangingStatus] = useState<string | null>(null);

  const STATUS_CYCLE = ['Upcoming', 'Live', 'Completed'] as const;

  const cycleStatus = async (f: Fixture) => {
    const curIdx = STATUS_CYCLE.indexOf(f.status as any);
    const nextStatus = STATUS_CYCLE[(curIdx + 1) % STATUS_CYCLE.length];
    setChangingStatus(f.id);
    try {
      await adminSaveTournamentFixture({
        id: f.id, tournamentId, matchTitle: f.matchTitle || `${f.teamA} vs ${f.teamB}`,
        teamA: f.teamA, teamB: f.teamB, matchDate: f.matchDate || undefined,
        venue: f.venue, scoreA: f.scoreA, scoreB: f.scoreB,
        status: nextStatus, result: f.result, matchNumber: f.matchNumber,
      });
      toast.success(`Match #${f.matchNumber} → ${nextStatus}`);
      onRefresh();
    } catch { toast.error('Failed to update status'); }
    finally { setChangingStatus(null); }
  };

  const startInlineEdit = (f: Fixture) => {
    setInlineEdits(prev => ({ ...prev, [f.id]: { scoreA: f.scoreA, scoreB: f.scoreB, result: f.result, status: f.status } }));
  };

  const cancelInlineEdit = (id: string) => {
    setInlineEdits(prev => { const n = { ...prev }; delete n[id]; return n; });
  };

  const saveInlineEdit = async (f: Fixture) => {
    const edit = inlineEdits[f.id];
    if (!edit) return;
    setSavingInline(f.id);
    try {
      await adminSaveTournamentFixture({
        id: f.id, tournamentId, matchTitle: f.matchTitle || `${f.teamA} vs ${f.teamB}`,
        teamA: f.teamA, teamB: f.teamB, matchDate: f.matchDate || undefined,
        venue: f.venue, scoreA: edit.scoreA, scoreB: edit.scoreB,
        status: edit.status, result: edit.result, matchNumber: f.matchNumber,
      });
      toast.success('Score updated');
      cancelInlineEdit(f.id);
      onRefresh();
    } catch { toast.error('Failed to update'); }
    finally { setSavingInline(null); }
  };

  const openEdit = (f: Fixture | 'new') => {
    setEditing(f);
    setForm(f === 'new' ? { matchTitle: '', teamA: teams[0]?.teamName ?? '', teamB: teams[1]?.teamName ?? '', matchDate: '', venue: '', scoreA: '', scoreB: '', status: 'Upcoming', result: '', matchNumber: fixtures.length + 1 } : { matchTitle: f.matchTitle, teamA: f.teamA, teamB: f.teamB, matchDate: f.matchDate ? f.matchDate.substring(0, 16) : '', venue: f.venue, scoreA: f.scoreA, scoreB: f.scoreB, status: f.status, result: f.result, matchNumber: f.matchNumber });
  };

  const handleSave = async () => {
    if (!form.teamA || !form.teamB) { toast.error('Both teams required'); return; }
    setSaving(true);
    try {
      await adminSaveTournamentFixture({
        id: editing !== 'new' ? (editing as Fixture).id : undefined,
        tournamentId, matchTitle: form.matchTitle || `${form.teamA} vs ${form.teamB}`,
        teamA: form.teamA, teamB: form.teamB, matchDate: form.matchDate || undefined,
        venue: form.venue, scoreA: form.scoreA, scoreB: form.scoreB,
        status: form.status, result: form.result, matchNumber: form.matchNumber,
      });
      toast.success('Fixture saved'); setEditing(null); onRefresh();
    } catch { toast.error('Failed'); } finally { setSaving(false); }
  };

  return (
    <div>
      <div className="flex justify-end mb-3">
        <Button size="sm" onClick={() => openEdit('new')}><Plus size={14} className="mr-1" /> Add Fixture</Button>
      </div>
      {fixtures.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border border-dashed rounded-xl">No fixtures yet</div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide w-10">#</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">Team A</th>
                  <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide w-20">Score</th>
                  <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide w-6">vs</th>
                  <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide w-20">Score</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">Team B</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide w-24">Status</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">Result</th>
                  <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide w-28">Actions</th>
                </tr>
              </thead>
              <tbody>
                {fixtures.map(f => {
                  const inEdit = inlineEdits[f.id];
                  const isSaving = savingInline === f.id;
                  return (
                    <tr key={f.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{f.matchNumber}</td>
                      <td className="px-3 py-2 font-semibold">{f.teamA}</td>
                      <td className="px-3 py-2 text-center">
                        {inEdit ? (
                          <input type="text" value={inEdit.scoreA} onChange={e => setInlineEdits(prev => ({ ...prev, [f.id]: { ...prev[f.id], scoreA: e.target.value } }))}
                            className="w-16 text-center text-sm font-bold rounded border border-input bg-background px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-ring" />
                        ) : (
                          <span className="font-bold text-primary tabular-nums">{f.scoreA || '—'}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center text-xs text-muted-foreground">vs</td>
                      <td className="px-3 py-2 text-center">
                        {inEdit ? (
                          <input type="text" value={inEdit.scoreB} onChange={e => setInlineEdits(prev => ({ ...prev, [f.id]: { ...prev[f.id], scoreB: e.target.value } }))}
                            className="w-16 text-center text-sm font-bold rounded border border-input bg-background px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-ring" />
                        ) : (
                          <span className="font-bold text-primary tabular-nums">{f.scoreB || '—'}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-semibold">{f.teamB}</td>
                      <td className="px-3 py-2">
                        {inEdit ? (
                          <select value={inEdit.status} onChange={e => setInlineEdits(prev => ({ ...prev, [f.id]: { ...prev[f.id], status: e.target.value } }))}
                            className="text-xs rounded border border-input bg-background px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-ring">
                            <option value="Upcoming">Upcoming</option>
                            <option value="Live">Live</option>
                            <option value="Completed">Completed</option>
                          </select>
                        ) : (
                          <StatusBadge status={f.status} />
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {inEdit ? (
                          <input type="text" value={inEdit.result} onChange={e => setInlineEdits(prev => ({ ...prev, [f.id]: { ...prev[f.id], result: e.target.value } }))}
                            placeholder="e.g. Team A won"
                            className="w-full text-xs rounded border border-input bg-background px-2 py-1 focus:outline-none focus:ring-1 focus:ring-ring" />
                        ) : (
                          <span className="text-xs text-muted-foreground">{f.result || '—'}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {inEdit ? (
                          <div className="flex gap-1 justify-end">
                            <Button size="sm" variant="default" className="h-7 text-xs px-2" disabled={isSaving} onClick={() => saveInlineEdit(f)}>
                              {isSaving ? '…' : 'Save'}
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs px-2" disabled={isSaving} onClick={() => cancelInlineEdit(f.id)}>
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <div className="flex gap-1 justify-end">
                            <Button size="sm" variant={f.status === 'Live' ? 'default' : 'outline'}
                              className={`h-7 text-xs px-2 gap-1 ${f.status === 'Upcoming' ? 'text-blue-600 hover:text-blue-700' : f.status === 'Live' ? '' : 'text-muted-foreground'}`}
                              disabled={changingStatus === f.id}
                              onClick={() => cycleStatus(f)}
                              title={`Change to ${STATUS_CYCLE[(STATUS_CYCLE.indexOf(f.status as any) + 1) % STATUS_CYCLE.length]}`}>
                              {changingStatus === f.id ? '…' : f.status === 'Upcoming' ? '▶ Go Live' : f.status === 'Live' ? '✓ End' : '↺ Reset'}
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs px-2 gap-1" onClick={() => startInlineEdit(f)}>
                              <Pencil size={11} /> Score
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => openEdit(f)}>
                              <Pencil size={11} />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editing !== null && (
        <Dialog open onOpenChange={o => !o && setEditing(null)}>
          <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing === 'new' ? 'Add Fixture' : 'Edit Fixture'}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Field label="Match Title"><Input value={form.matchTitle} onChange={e => setForm(p => ({ ...p, matchTitle: e.target.value }))} placeholder="Auto-generated if empty" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Team A *">
                  <Select value={form.teamA} onValueChange={v => setForm(p => ({ ...p, teamA: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select team" /></SelectTrigger>
                    <SelectContent>
                      {teams.map(t => <SelectItem key={t.id} value={t.teamName}>{t.teamName}</SelectItem>)}
                      <SelectItem value="TBD">TBD</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Team B *">
                  <Select value={form.teamB} onValueChange={v => setForm(p => ({ ...p, teamB: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select team" /></SelectTrigger>
                    <SelectContent>
                      {teams.map(t => <SelectItem key={t.id} value={t.teamName}>{t.teamName}</SelectItem>)}
                      <SelectItem value="TBD">TBD</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Match Date & Time"><Input type="datetime-local" value={form.matchDate} onChange={e => setForm(p => ({ ...p, matchDate: e.target.value }))} /></Field>
                <Field label="Match #"><Input type="number" value={form.matchNumber} onChange={e => setForm(p => ({ ...p, matchNumber: Number(e.target.value) }))} /></Field>
              </div>
              <Field label="Venue"><Input value={form.venue} onChange={e => setForm(p => ({ ...p, venue: e.target.value }))} /></Field>
              <Field label="Status">
                <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Upcoming">Upcoming</SelectItem>
                    <SelectItem value="Live">Live</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Score A"><Input value={form.scoreA} onChange={e => setForm(p => ({ ...p, scoreA: e.target.value }))} placeholder="e.g. 2" /></Field>
                <Field label="Score B"><Input value={form.scoreB} onChange={e => setForm(p => ({ ...p, scoreB: e.target.value }))} placeholder="e.g. 1" /></Field>
              </div>
              <Field label="Result"><Input value={form.result} onChange={e => setForm(p => ({ ...p, result: e.target.value }))} placeholder="e.g. Team A won 2-1" /></Field>
              <div className="flex gap-2"><Button className="flex-1" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
