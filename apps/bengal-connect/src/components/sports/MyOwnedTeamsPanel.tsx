import { useEffect, useState } from 'react';
import { getMyOwnedTeams } from 'zitejs/api';
import type { GetMyOwnedTeamsOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Crown } from 'lucide-react';

type T = GetMyOwnedTeamsOutputType['teams'][0];
const badge: Record<string, string> = { Approved: 'bg-green-100 text-green-700', Rejected: 'bg-red-100 text-red-700' };

export default function MyOwnedTeamsPanel() {
  const [teams, setTeams] = useState<T[] | null>(null);
  useEffect(() => { getMyOwnedTeams({}).then(r => setTeams(r.teams)).catch(() => setTeams([])); }, []);
  if (!teams) return <Skeleton className="h-20 rounded-xl" />;
  if (teams.length === 0) return null;
  return (
    <div className="space-y-3 mb-4">
      <p className="text-sm font-semibold flex items-center gap-1.5"><Crown size={15} className="text-primary" /> My Teams (Owner)</p>
      {teams.map(t => (
        <div key={t.id} className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm flex-1">{t.teamName || 'Team not assigned yet'}</p>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${badge[t.status] ?? 'bg-amber-100 text-amber-700'}`}>{t.status === 'New' || t.status === 'Reviewed' ? 'Pending approval' : t.status}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t.tournamentName}</p>
          {t.teamName && (t.players.length === 0
            ? <p className="text-xs text-muted-foreground">Players haven't been selected yet.</p>
            : <ol className="text-xs space-y-0.5 list-decimal pl-4">
                {t.players.map((p, i) => <li key={i}><span className="font-medium">{p.name}</span>{p.position ? ` · ${p.position}` : ''}{p.phone ? ` · ${p.phone}` : ''}</li>)}
              </ol>)}
        </div>
      ))}
    </div>
  );
}
