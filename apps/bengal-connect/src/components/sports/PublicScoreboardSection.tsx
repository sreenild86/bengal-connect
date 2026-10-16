import { useEffect, useState, useCallback } from 'react';
import { getTournaments, getTournamentDetails } from 'zitejs/api';
import type { GetTournamentsOutputType, GetTournamentDetailsOutputType } from 'zitejs/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { BarChart3, Trophy } from 'lucide-react';
import { ScoreboardContent } from './DetailedScoreboardPanel';

type Tournament = GetTournamentsOutputType['tournaments'][0];

export default function PublicScoreboardSection() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [details, setDetails] = useState<GetTournamentDetailsOutputType | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    getTournaments({}).then(r => {
      // Show tournaments that are In Progress or Completed with fixtures
      const relevant = r.tournaments.filter(t => t.status === 'In Progress' || t.status === 'Completed' || t.status === 'Registration Closed');
      // Sort: most upcoming first (closest future startDate), then in-progress, then completed
      const now = new Date().toISOString().slice(0, 10); // date-only for fair comparison
      relevant.sort((a, b) => {
        const aStart = a.startDate || '';
        const bStart = b.startDate || '';
        const aFuture = aStart >= now;
        const bFuture = bStart >= now;
        if (aFuture && bFuture) return aStart.localeCompare(bStart);
        if (aFuture && !bFuture) return -1;
        if (!aFuture && bFuture) return 1;
        const sp: Record<string, number> = { 'In Progress': 0, 'Registration Closed': 1, 'Completed': 2 };
        const pa = sp[a.status] ?? 9;
        const pb = sp[b.status] ?? 9;
        if (pa !== pb) return pa - pb;
        return bStart.localeCompare(aStart);
      });
      setTournaments(relevant);
      if (relevant.length > 0) setSelectedId(relevant[0].id);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingDetails(true);
    getTournamentDetails({ tournamentId: selectedId })
      .then(d => setDetails(d))
      .catch(() => {})
      .finally(() => setLoadingDetails(false));
  }, [selectedId]);

  // Auto-refresh every 30s when there are live matches
  const hasLive = details?.fixtures.some(f => f.status === 'Live');
  useEffect(() => {
    if (!hasLive || !selectedId) return;
    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      getTournamentDetails({ tournamentId: selectedId })
        .then(d => setDetails(d))
        .catch(() => {});
    }, 30_000);
    return () => clearInterval(interval);
  }, [hasLive, selectedId]);

  const refreshPoints = useCallback(async () => {
    if (!selectedId) return;
    const d = await getTournamentDetails({ tournamentId: selectedId });
    setDetails(d);
  }, [selectedId]);

  if (loading) return <Skeleton className="h-32 rounded-2xl mb-6" />;
  if (tournaments.length === 0) return null;

  // Only show if there are fixtures or teams
  const hasContent = details && (details.fixtures.length > 0 || details.teams.length > 0);

  return (
    <div className="mb-8">
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-primary/5 to-accent/5 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
              <BarChart3 size={20} className="text-primary" /> Detailed Scoreboard
            </h3>
            {tournaments.length > 1 && (
              <Select value={selectedId} onValueChange={setSelectedId}>
                <SelectTrigger className="w-full sm:w-[260px] bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {tournaments.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      <span className="flex items-center gap-2">
                        <span>{t.sportEmoji}</span> {t.tournamentName}
                        {t.status === 'In Progress' && <span className="text-[10px] font-bold text-primary ml-1">LIVE</span>}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {details && (
            <p className="text-xs text-muted-foreground mt-1">
              {details.tournament.sportEmoji} {details.tournament.sportName} · {details.tournament.month} {details.tournament.year}
              {details.tournament.venue ? ` · ${details.tournament.venue}` : ''}
            </p>
          )}
        </div>

        {/* Content */}
        <div className="p-5">
          {loadingDetails ? (
            <div className="space-y-3">{[1,2].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
          ) : hasContent ? (
            <ScoreboardContent details={details!} compact onRefreshPoints={refreshPoints} />
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Trophy size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm">Scoreboard will be available once matches begin.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
