import { useEffect, useState, useCallback } from 'react';
import { getTournaments, getTournamentDetails } from 'zitejs/api';
import type { GetTournamentsOutputType, GetTournamentDetailsOutputType } from 'zitejs/api';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Skeleton } from '@project/components/ui/skeleton';
import { Button } from '@project/components/ui/button';
import { Trophy, Calendar, MapPin, Swords, Medal, Clock, BarChart3, RefreshCw, Zap, Users } from 'lucide-react';
import { format } from 'date-fns';

/** Parse an ISO datetime stored without proper TZ (local time saved as UTC) and format it as-is */
function formatMatchDate(isoStr: string, fmt: string): string {
  if (!isoStr) return '';
  // Extract UTC components and treat them as local to avoid timezone shift
  const d = new Date(isoStr);
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
  return format(local, fmt);
}

type Tournament = GetTournamentsOutputType['tournaments'][0];
type Details = GetTournamentDetailsOutputType;

export default function DetailedScoreboardPanel() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [details, setDetails] = useState<Details | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    getTournaments({ includeAll: true }).then(r => {
      const active = r.tournaments.filter(t => t.status === 'In Progress' || t.status === 'Registration Closed' || t.status === 'Registration Open' || t.status === 'Completed');
      // Sort: most upcoming first (closest future startDate), then in-progress, then completed
      const now = new Date().toISOString().slice(0, 10); // date-only for fair comparison with startDate
      active.sort((a, b) => {
        const aStart = a.startDate || '';
        const bStart = b.startDate || '';
        const aFuture = aStart >= now;
        const bFuture = bStart >= now;
        // Upcoming/future tournaments first, sorted by nearest start date ascending
        if (aFuture && bFuture) return aStart.localeCompare(bStart);
        if (aFuture && !bFuture) return -1;
        if (!aFuture && bFuture) return 1;
        // For past/ongoing: In Progress before Completed, then by most recent start date
        const statusPriority: Record<string, number> = { 'In Progress': 0, 'Registration Open': 1, 'Registration Closed': 2, 'Completed': 3 };
        const pa = statusPriority[a.status] ?? 9;
        const pb = statusPriority[b.status] ?? 9;
        if (pa !== pb) return pa - pb;
        return bStart.localeCompare(aStart);
      });
      setTournaments(active);
      if (active.length > 0) setSelectedId(active[0].id);
    }).finally(() => setLoading(false));
  }, []);

  const loadDetails = useCallback(async () => {
    if (!selectedId) return;
    setLoadingDetails(true);
    try {
      const d = await getTournamentDetails({ tournamentId: selectedId });
      setDetails(d);
    } catch {}
    finally { setLoadingDetails(false); }
  }, [selectedId]);

  useEffect(() => { loadDetails(); }, [loadDetails]);

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;

  if (tournaments.length === 0) {
    return (
      <div className="text-center py-16 border border-dashed border-border rounded-xl text-muted-foreground">
        <BarChart3 size={40} className="mx-auto mb-3 opacity-30" />
        <p className="font-medium">No active tournaments</p>
        <p className="text-sm mt-1">Create a tournament and add fixtures to see the scoreboard here.</p>
      </div>
    );
  }

  const selected = tournaments.find(t => t.id === selectedId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={selectedId} onValueChange={setSelectedId}>
          <SelectTrigger className="w-full sm:w-[280px]">
            <SelectValue placeholder="Select tournament" />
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
        <Button variant="outline" size="sm" className="gap-1.5" onClick={loadDetails} disabled={loadingDetails}>
          <RefreshCw size={13} className={loadingDetails ? 'animate-spin' : ''} /> Refresh
        </Button>
        {selected && (
          <span className="text-xs text-muted-foreground ml-auto">
            This scoreboard is visible on the public Sports page
          </span>
        )}
      </div>

      {loadingDetails ? (
        <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : details ? (
        <ScoreboardContent details={details} onRefreshPoints={loadDetails} />
      ) : null}
    </div>
  );
}

export function ScoreboardContent({ details, compact, onRefreshPoints }: { details: Details; compact?: boolean; onRefreshPoints?: () => Promise<void> | void }) {
  const { tournament: t, teams, fixtures } = details;
  const liveFixtures = fixtures.filter(f => f.status === 'Live');
  const completedFixtures = fixtures.filter(f => f.status === 'Completed').sort((a, b) => b.matchNumber - a.matchNumber);
  const upcomingFixtures = fixtures.filter(f => f.status === 'Upcoming').sort((a, b) => a.matchNumber - b.matchNumber);
  const sortedTeams = [...teams].sort((a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor);

  return (
    <div className="space-y-6">
      {/* Tournament header (compact for public view) */}
      {!compact && (
        <div className="rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-accent/5 p-5">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{t.sportEmoji}</span>
            <div>
              <h3 className="text-lg font-bold text-foreground">{t.tournamentName}</h3>
              <p className="text-xs text-muted-foreground">{t.sportName} · {t.month} {t.year} · {t.venue}</p>
            </div>
          </div>
        </div>
      )}

      {/* Live matches */}
      {liveFixtures.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-destructive" />
            </span>
            <span className="text-sm font-bold uppercase tracking-wider text-destructive">Live Matches</span>
          </div>
          <div className="grid gap-4">
            {liveFixtures.map(f => (
              <LiveMatchCard key={f.id} fixture={f} />
            ))}
          </div>
        </div>
      )}

      {/* Points Table — grouped if teams have groups */}
      {sortedTeams.length > 0 && <PointsTableSection teams={sortedTeams} onRefresh={onRefreshPoints} />}

      {/* Recent Results */}
      {completedFixtures.length > 0 && (
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
            <Swords size={14} /> Match Results
          </h3>
          <div className="space-y-2">
            {completedFixtures.map(f => (
              <MatchResultCard key={f.id} fixture={f} />
            ))}
          </div>
        </div>
      )}

      {/* Upcoming */}
      {upcomingFixtures.length > 0 && (
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
            <Clock size={14} /> Upcoming Matches
          </h3>
          <div className="space-y-2">
            {upcomingFixtures.map(f => (
              <UpcomingMatchCard key={f.id} fixture={f} />
            ))}
          </div>
        </div>
      )}

      {/* No fixtures at all */}
      {fixtures.length === 0 && teams.length === 0 && (
        <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
          <BarChart3 size={36} className="mx-auto mb-3 opacity-30" />
          <p>No fixtures or teams added yet.</p>
          <p className="text-sm mt-1">Add teams and fixtures under Tournaments to see the scoreboard.</p>
        </div>
      )}
    </div>
  );
}

type Team = Details['teams'][0];

function PointsTableSection({ teams, onRefresh }: { teams: Team[]; onRefresh?: () => Promise<void> | void }) {
  const [refreshing, setRefreshing] = useState(false);
  const handleRefresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try { await onRefresh(); } catch {} finally { setRefreshing(false); }
  };

  // Check if any team has a group — if so, split into group tables
  const groups = [...new Set(teams.map(t => t.group).filter(Boolean))].sort();
  const hasGroups = groups.length > 1;

  const header = (
    <div className="flex items-center gap-2 mb-3">
      <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <Medal size={14} /> Points Table
      </h3>
      {onRefresh && (
        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground" onClick={handleRefresh} disabled={refreshing} title="Refresh points table">
          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
        </Button>
      )}
    </div>
  );

  if (!hasGroups) {
    return (
      <div>
        {header}
        <GroupTable teams={teams} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      <div className="grid gap-5 md:grid-cols-2">
        {groups.map(g => {
          const groupTeams = teams.filter(t => t.group === g).sort((a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor);
          return (
            <div key={g}>
              <p className="text-xs font-bold uppercase tracking-wider text-primary mb-2">{g}</p>
              <GroupTable teams={groupTeams} />
            </div>
          );
        })}
      </div>
      {/* Teams without a group */}
      {teams.some(t => !t.group) && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Other</p>
          <GroupTable teams={teams.filter(t => !t.group)} />
        </div>
      )}
    </div>
  );
}

function GroupTable({ teams }: { teams: Team[] }) {
  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      {/* Desktop table */}
      <div className="hidden sm:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/60">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">#</th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide">Team</th>
              <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">W</th>
              <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">D</th>
              <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">L</th>
              <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">Goals <span className="normal-case font-normal text-muted-foreground">(GF-GA = GD)</span></th>
              <th className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide">Pts</th>
            </tr>
          </thead>
          <tbody>
            {teams.map((tm, i) => {
              const gd = tm.goalsFor - tm.goalsAgainst;
              return (
                <tr key={tm.id} className={`border-t border-border ${i === 0 ? 'bg-primary/5' : ''}`}>
                  <td className="px-3 py-2 font-medium text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2">
                    <p className="font-semibold text-foreground">{tm.teamName}</p>
                    {tm.captain && <p className="text-[10px] text-muted-foreground">C: {tm.captain}</p>}
                  </td>
                  <td className="px-3 py-2 text-center font-semibold text-green-600">{tm.wins}</td>
                  <td className="px-3 py-2 text-center font-semibold text-muted-foreground">{tm.draws}</td>
                  <td className="px-3 py-2 text-center font-semibold text-destructive">{tm.losses}</td>
                  <td className="px-3 py-2 text-center tabular-nums">
                    <span>{tm.goalsFor}-{tm.goalsAgainst}</span>
                    <span className={`ml-1 font-semibold ${gd > 0 ? 'text-green-600' : gd < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>= {gd > 0 ? `+${gd}` : gd}</span>
                  </td>
                  <td className="px-3 py-2 text-center font-black text-primary text-lg">{tm.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {/* Mobile card list */}
      <div className="sm:hidden divide-y divide-border">
        {teams.map((tm, i) => {
          const gd = tm.goalsFor - tm.goalsAgainst;
          return (
            <div key={tm.id} className={`px-3 py-3 ${i === 0 ? 'bg-primary/5' : ''}`}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-medium text-muted-foreground shrink-0">{i + 1}.</span>
                  <p className="font-semibold text-foreground text-sm truncate">{tm.teamName}</p>
                </div>
                <span className="font-black text-primary text-xl tabular-nums shrink-0 ml-2">{tm.points}<span className="text-[10px] font-semibold text-muted-foreground ml-0.5">pts</span></span>
              </div>
              {tm.captain && <p className="text-[10px] text-muted-foreground mb-1.5 ml-5">C: {tm.captain}</p>}
              <div className="flex items-center gap-3 ml-5 text-xs tabular-nums">
                <span className="text-green-600 font-semibold">W {tm.wins}</span>
                <span className="text-muted-foreground font-semibold">D {tm.draws}</span>
                <span className="text-destructive font-semibold">L {tm.losses}</span>
                <span className="text-muted-foreground">·</span>
                <span>
                  {tm.goalsFor}-{tm.goalsAgainst}
                  <span className={`ml-1 font-semibold ${gd > 0 ? 'text-green-600' : gd < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>({gd > 0 ? `+${gd}` : gd})</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type Fixture = Details['fixtures'][0];

function LiveMatchCard({ fixture: f }: { fixture: Fixture }) {
  return (
    <div className="relative rounded-2xl border-2 border-primary/30 bg-card p-5 overflow-hidden">
      <div className="absolute -top-12 -right-12 w-32 h-32 bg-primary/10 rounded-full blur-2xl pointer-events-none" />
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-muted-foreground">Match #{f.matchNumber} · {f.matchTitle}</span>
        <div className="flex items-center gap-1.5">
          <Zap size={12} className="text-primary" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Live</span>
        </div>
      </div>
      <div className="flex items-center justify-center gap-4 sm:gap-8 py-4">
        <div className="flex-1 text-center">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-2">
            <span className="text-xl font-black text-primary">{f.teamA.charAt(0)}</span>
          </div>
          <p className="font-bold text-foreground text-sm">{f.teamA}</p>
        </div>
        <div className="text-center">
          <div className="flex items-center gap-3">
            <span className="text-3xl font-black text-foreground tabular-nums">{f.scoreA || '-'}</span>
            <span className="text-lg font-bold text-muted-foreground/50">:</span>
            <span className="text-3xl font-black text-foreground tabular-nums">{f.scoreB || '-'}</span>
          </div>
          {f.venue && (
            <p className="text-[10px] text-muted-foreground mt-2 flex items-center justify-center gap-1">
              <MapPin size={9} /> {f.venue}
            </p>
          )}
        </div>
        <div className="flex-1 text-center">
          <div className="w-12 h-12 rounded-2xl bg-accent/20 flex items-center justify-center mx-auto mb-2">
            <span className="text-xl font-black text-accent-foreground">{f.teamB.charAt(0)}</span>
          </div>
          <p className="font-bold text-foreground text-sm">{f.teamB}</p>
        </div>
      </div>
    </div>
  );
}

function MatchResultCard({ fixture: f }: { fixture: Fixture }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground font-mono w-7 shrink-0">#{f.matchNumber}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold text-foreground">{f.teamA}</span>
            <span className="font-bold text-primary tabular-nums">{f.scoreA}</span>
            <span className="text-muted-foreground text-xs">vs</span>
            <span className="font-bold text-primary tabular-nums">{f.scoreB}</span>
            <span className="font-semibold text-foreground">{f.teamB}</span>
          </div>
          {f.result && (
            <p className="text-xs text-primary font-medium mt-0.5">{f.result}</p>
          )}
        </div>
        {f.matchDate && (
          <span className="text-[10px] text-muted-foreground shrink-0 flex items-center gap-1">
            <Calendar size={9} /> {formatMatchDate(f.matchDate, 'MMM d, h:mm a')}
          </span>
        )}
      </div>
    </div>
  );
}

function UpcomingMatchCard({ fixture: f }: { fixture: Fixture }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
      <span className="text-xs text-muted-foreground font-mono w-7 shrink-0">#{f.matchNumber}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-foreground">{f.teamA}</span>
          <span className="text-muted-foreground text-xs">vs</span>
          <span className="font-semibold text-foreground">{f.teamB}</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {f.matchDate && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
              <Clock size={9} /> {formatMatchDate(f.matchDate, 'MMM d, h:mm a')}
            </span>
          )}
          {f.venue && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
              <MapPin size={9} /> {f.venue}
            </span>
          )}
        </div>
      </div>
      <span className="text-[10px] font-medium bg-muted text-muted-foreground px-2 py-1 rounded-full shrink-0">Upcoming</span>
    </div>
  );
}
