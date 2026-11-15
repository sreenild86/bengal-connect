import { useCallback, useEffect, useState } from 'react';
import { adminGetTeamOwners, adminAssignOwnerTeam } from 'zitejs/api';
import type { AdminGetTeamOwnersOutputType, GetTournamentDetailsOutputType } from 'zitejs/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { Input } from '@project/components/ui/input';
import { toast } from 'sonner';
import { Crown, Phone, Mail, Users } from 'lucide-react';

type Owner = AdminGetTeamOwnersOutputType['owners'][0];
type Team = GetTournamentDetailsOutputType['teams'][0];
type Player = { id: string; memberName: string; phone: string; assignedTeam: string };

export default function TeamOwnersTab({ tournamentId, teams, participants, spots }: {
  tournamentId: string; teams: Team[]; participants: Player[]; spots: number;
}) {
  const [owners, setOwners] = useState<Owner[] | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try { setOwners((await adminGetTeamOwners({ tournamentId })).owners); }
    catch { toast.error('Failed to load team owners'); setOwners([]); }
  }, [tournamentId]);
  useEffect(() => { load(); }, [load]);

  const assign = async (o: Owner, teamName: string) => {
    const prev = owners;
    setOwners(list => list?.map(x => x.id === o.id ? { ...x, ownedTeam: teamName } : x) ?? null);
    try { await adminAssignOwnerTeam({ submissionId: o.id, tournamentId, teamName }); toast.success(teamName ? `${o.name} now owns ${teamName}` : 'Team unlinked'); }
    catch { setOwners(prev); toast.error('Failed to link team'); }
  };

  if (!owners) return <div className="space-y-2">{[1, 2].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;

  const q = search.toLowerCase();
  const shown = owners.filter(o => !q || o.name.toLowerCase().includes(q) || o.phone.includes(q) || o.ownedTeam.toLowerCase().includes(q));
  const playersOf = (team: string) => {
    if (!team) return [];
    const t = teams.find(x => x.teamName === team);
    const names = new Set((t?.playerNames ?? '').split(',').map(n => n.trim().toLowerCase()).filter(Boolean));
    return participants.filter(p => p.assignedTeam === team || names.has(p.memberName.toLowerCase()));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs px-2.5 py-1 rounded-full bg-muted font-medium">Owners: {owners.length}{spots ? ` / ${spots} spots` : ''}</span>
        <div className="flex-1" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search owners…" className="h-8 w-48 text-xs" />
      </div>
      {shown.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border border-dashed rounded-xl text-sm">No team owner registrations yet</div>
      ) : shown.map(o => {
        const players = playersOf(o.ownedTeam);
        return (
          <div key={o.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Crown size={16} className="text-primary" /></div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold">{o.name || '—'}</p>
                <div className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  {o.phone && <span className="flex items-center gap-1"><Phone size={10} />{o.phone}</span>}
                  {o.email && <span className="flex items-center gap-1"><Mail size={10} />{o.email}</span>}
                  {o.submittedAt && <span>Applied {new Date(o.submittedAt).toLocaleDateString()}</span>}
                </div>
              </div>
              <div className="w-48">
                <Select value={o.ownedTeam || 'none'} onValueChange={v => assign(o, v === 'none' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Link to team" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No team yet</SelectItem>
                    {teams.map(t => <SelectItem key={t.id} value={t.teamName}>{t.teamName}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {o.answers.length > 0 && (
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs bg-muted/40 rounded-lg p-3">
                {o.answers.map((a, i) => (
                  <div key={i} className="min-w-0"><dt className="text-muted-foreground">{a.label}</dt><dd className="font-medium break-words">{a.value || '—'}</dd></div>
                ))}
              </dl>
            )}
            {o.ownedTeam && (
              <div>
                <p className="text-xs font-semibold flex items-center gap-1 mb-1.5"><Users size={12} /> {o.ownedTeam} players ({players.length})</p>
                {players.length === 0 ? <p className="text-xs text-muted-foreground">No players selected in this team yet.</p> : (
                  <div className="flex flex-wrap gap-1">
                    {players.map(p => <span key={p.id} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{p.memberName}{p.phone ? ` · ${p.phone}` : ''}</span>)}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
