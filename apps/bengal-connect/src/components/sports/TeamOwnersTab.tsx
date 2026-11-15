import { useCallback, useEffect, useState } from 'react';
import { adminGetTeamOwners, adminAssignOwnerTeam } from 'zitejs/api';
import type { AdminGetTeamOwnersOutputType, GetTournamentDetailsOutputType } from 'zitejs/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { Input } from '@project/components/ui/input';
import { toast } from 'sonner';

type Owner = AdminGetTeamOwnersOutputType['owners'][0];
type Team = GetTournamentDetailsOutputType['teams'][0];

const jersey = (o: Owner) => o.answers.find(a => /jersey|t-?shirt|size/i.test(a.label))?.value || '—';

export default function TeamOwnersTab({ tournamentId, teams, spots }: { tournamentId: string; teams: Team[]; spots: number }) {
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
    try { await adminAssignOwnerTeam({ submissionId: o.id, tournamentId, teamName }); toast.success(teamName ? `${o.name} → ${teamName}` : 'Team unlinked'); }
    catch { setOwners(prev); toast.error('Failed to link team'); }
  };

  if (!owners) return <Skeleton className="h-32 rounded-xl" />;
  const q = search.toLowerCase();
  const shown = owners.filter(o => !q || o.name.toLowerCase().includes(q) || o.phone.includes(q) || o.ownedTeam.toLowerCase().includes(q));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs px-2.5 py-1 rounded-full bg-muted font-medium">Owners: {owners.length}{spots ? ` / ${spots} spots` : ''}</span>
        <div className="flex-1" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search owners…" className="h-8 w-48 text-xs" />
      </div>
      {shown.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border border-dashed rounded-xl text-sm">No team owner registrations yet</div>
      ) : (
        <div className="rounded-xl border border-border overflow-x-auto bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>{['Name', 'Phone', 'Jersey Size', 'Team'].map(h => <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide">{h}</th>)}</tr>
            </thead>
            <tbody>
              {shown.map(o => (
                <tr key={o.id} className="border-t border-border">
                  <td className="px-4 py-2 font-medium">{o.name || '—'}</td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">{o.phone || '—'}</td>
                  <td className="px-4 py-2 text-xs">{jersey(o)}</td>
                  <td className="px-4 py-2 w-52">
                    <Select value={o.ownedTeam || 'none'} onValueChange={v => assign(o, v === 'none' ? '' : v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No team yet</SelectItem>
                        {o.ownedTeam && !teams.some(t => t.teamName === o.ownedTeam) && <SelectItem value={o.ownedTeam}>{o.ownedTeam}</SelectItem>}
                        {teams.map(t => <SelectItem key={t.id} value={t.teamName}>{t.teamName}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
