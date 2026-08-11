import { useEffect, useState } from 'react';
import { getMyTournamentStatus } from 'zitejs/api';
import type { GetMyTournamentStatusOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Button } from '@project/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Ticket, CheckCircle2, Clock, XCircle, ChevronRight, QrCode } from 'lucide-react';

type Participation = GetMyTournamentStatusOutputType['participations'][0];

export default function MyParticipationsPanel({ onViewTournament }: { onViewTournament: (id: string) => void }) {
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);
  const [qrParticipation, setQrParticipation] = useState<Participation | null>(null);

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
              {p.playingPosition && <p className="text-xs text-primary font-medium mt-0.5">Position: {p.playingPosition}</p>}
              {p.level && <p className="text-xs text-muted-foreground mt-0.5">Level: {p.level}</p>}
            </div>
            <StatusBadge status={p.status} />
          </div>
          {p.status === 'Approved' && (
            <div className="mt-3 p-2.5 rounded-lg bg-green-50 border border-green-200">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Ticket size={14} className="text-green-600" />
                    <span className="text-xs font-semibold text-green-700">Entry Pass: {p.entryPassId}</span>
                  </div>
                  {p.assignedTeam && <p className="text-xs text-green-600 mt-1">Team: {p.assignedTeam}</p>}
                </div>
                <Button variant="outline" size="sm" className="h-7 gap-1 text-xs border-green-300 text-green-700 hover:bg-green-100" onClick={() => setQrParticipation(p)}>
                  <QrCode size={12} /> View QR
                </Button>
              </div>
            </div>
          )}
          <Button variant="ghost" size="sm" className="w-full mt-2 gap-1 text-xs" onClick={() => onViewTournament(p.tournamentId)}>
            View Tournament <ChevronRight size={12} />
          </Button>
        </div>
      ))}

      {qrParticipation && (
        <Dialog open onOpenChange={o => !o && setQrParticipation(null)}>
          <DialogContent className="max-w-xs">
            <DialogHeader>
              <DialogTitle className="text-center text-base">Player QR Code</DialogTitle>
            </DialogHeader>
            <PlayerQrCard participation={qrParticipation} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function PlayerQrCard({ participation: p }: { participation: Participation }) {
  const qrData = `Name: ${p.memberName}\nTeam: ${p.assignedTeam || 'N/A'}\nPosition: ${p.playingPosition || 'N/A'}\nLevel: ${p.level || 'N/A'}\nPhone: ${p.phone || 'N/A'}\nTournament: ${p.tournamentName}\nEntry Pass: ${p.entryPassId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrData)}`;

  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div className="p-3 bg-white rounded-xl border border-border shadow-sm">
        <img src={qrUrl} alt="Player QR Code" className="w-[180px] h-[180px]" />
      </div>
      <div className="text-center space-y-1">
        <p className="font-bold text-foreground">{p.memberName}</p>
        {p.assignedTeam && <p className="text-sm font-semibold text-primary">🏆 {p.assignedTeam}</p>}
        {p.playingPosition && <p className="text-sm text-muted-foreground font-medium">{p.playingPosition}</p>}
        {p.level && <p className="text-xs text-muted-foreground">Level: {p.level}</p>}
        {p.phone && <p className="text-xs text-muted-foreground">{p.phone}</p>}
        <p className="text-xs text-muted-foreground font-mono">{p.entryPassId}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'Approved') return <span className="flex items-center gap-1 text-xs font-medium text-green-600 bg-green-100 px-2 py-1 rounded-full"><CheckCircle2 size={11} /> Approved</span>;
  if (status === 'Rejected') return <span className="flex items-center gap-1 text-xs font-medium text-red-500 bg-red-100 px-2 py-1 rounded-full"><XCircle size={11} /> Rejected</span>;
  return <span className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-100 px-2 py-1 rounded-full"><Clock size={11} /> Pending</span>;
}
