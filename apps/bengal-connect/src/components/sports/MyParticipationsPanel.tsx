import { useEffect, useState } from 'react';
import { getMyTournamentStatus } from 'zite-endpoints-sdk';
import type { GetMyTournamentStatusOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Ticket, CheckCircle2, Clock, XCircle, ChevronRight } from 'lucide-react';

type Participation = GetMyTournamentStatusOutputType['participations'][0];

export default function MyParticipationsPanel({ onViewTournament }: { onViewTournament: (id: string) => void }) {
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyTournamentStatus({}).then(r => setParticipations(r.participations)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;

  if (participations.length === 0) {
    return (
      <div className="text-center py-10 text-muted-foreground">
        <Ticket size={36} className="mx-auto mb-3 opacity-30" />
        <p className="font-medium">No tournament registrations yet</p>
        <p className="text-sm mt-1">Register for a tournament to see your participations here</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {participations.map(p => (
        <div key={p.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{p.sportEmoji}</span>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-foreground truncate">{p.tournamentName}</p>
              <p className="text-xs text-muted-foreground">{p.sportName}</p>
            </div>
            <StatusBadge status={p.status} />
          </div>
          {p.status === 'Approved' && (
            <div className="mt-3 p-2.5 rounded-lg bg-green-50 border border-green-200">
              <div className="flex items-center gap-2">
                <Ticket size={14} className="text-green-600" />
                <span className="text-xs font-semibold text-green-700">Entry Pass: {p.entryPassId}</span>
              </div>
              {p.assignedTeam && <p className="text-xs text-green-600 mt-1">Team: {p.assignedTeam}</p>}
            </div>
          )}
          <Button variant="ghost" size="sm" className="w-full mt-2 gap-1 text-xs" onClick={() => onViewTournament(p.tournamentId)}>
            View Tournament <ChevronRight size={12} />
          </Button>
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'Approved') return <span className="flex items-center gap-1 text-xs font-medium text-green-600 bg-green-100 px-2 py-1 rounded-full"><CheckCircle2 size={11} /> Approved</span>;
  if (status === 'Rejected') return <span className="flex items-center gap-1 text-xs font-medium text-red-500 bg-red-100 px-2 py-1 rounded-full"><XCircle size={11} /> Rejected</span>;
  return <span className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-100 px-2 py-1 rounded-full"><Clock size={11} /> Pending</span>;
}
