import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLiveScoreboard } from 'zitejs/api';
import type { GetLiveScoreboardOutputType } from 'zitejs/api';
import { Trophy, MapPin, Clock, ChevronRight, Zap, CalendarDays } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { format } from 'date-fns';

function formatMatchDate(isoStr: string, fmt: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
  return format(local, fmt);
}

type Match = GetLiveScoreboardOutputType['liveMatches'][0];
type Tournament = GetLiveScoreboardOutputType['tournament'];

export default function LiveScoreboard() {
  const [data, setData] = useState<GetLiveScoreboardOutputType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      getLiveScoreboard({}).then(setData).catch(() => {}).finally(() => setLoading(false));
    }, 1800);
    return () => clearTimeout(t);
  }, []);

  // Auto-refresh every 30s when there are live matches
  useEffect(() => {
    if (!data?.liveMatches?.length) return;
    const interval = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      getLiveScoreboard({}).then(setData).catch(() => {});
    }, 30_000);
    return () => clearInterval(interval);
  }, [data?.liveMatches?.length]);

  if (loading) return <ScoreboardSkeleton />;
  if (!data?.tournament) return null;

  const { tournament, liveMatches, upcomingMatches, recentMatches } = data;
  const hasContent = liveMatches.length > 0 || upcomingMatches.length > 0 || recentMatches.length > 0;
  if (!hasContent) return null;

  return (
    <section className="py-12 bg-gradient-to-b from-card to-background">
      <div className="container mx-auto px-4 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Trophy size={22} className="text-primary" /> Sports Scoreboard
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-lg">{tournament.sportEmoji}</span>
              <span className="text-sm font-semibold text-foreground">{tournament.name}</span>
              {tournament.status === 'In Progress' && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary px-2 py-0.5 rounded-full border border-primary/20">
                  Live Tournament
                </span>
              )}
            </div>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/sports" className="flex items-center gap-1">View All <ChevronRight size={16} /></Link>
          </Button>
        </div>

        {/* Live Matches */}
        {liveMatches.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-destructive opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-destructive" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-destructive">Live Now</span>
            </div>
            <div className="grid gap-4">
              {liveMatches.map(m => <LiveMatchCard key={m.id} match={m} />)}
            </div>
          </div>
        )}

        {/* Upcoming & Recent in 2-col */}
        <div className="grid md:grid-cols-2 gap-6">
          {upcomingMatches.length > 0 && (
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <Clock size={14} /> Upcoming
              </h3>
              <div className="space-y-2">
                {upcomingMatches.map(m => <CompactMatchCard key={m.id} match={m} variant="upcoming" />)}
              </div>
            </div>
          )}
          {recentMatches.length > 0 && (
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
                <CalendarDays size={14} /> Recent Results
              </h3>
              <div className="space-y-2">
                {recentMatches.map(m => <CompactMatchCard key={m.id} match={m} variant="completed" />)}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function LiveMatchCard({ match }: { match: Match }) {
  return (
    <div className="relative rounded-2xl border-2 border-primary/30 bg-card p-5 overflow-hidden">
      {/* Glow accent */}
      <div className="absolute -top-12 -right-12 w-32 h-32 bg-primary/10 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-medium text-muted-foreground">{match.matchTitle}</span>
        <div className="flex items-center gap-1.5">
          <Zap size={12} className="text-primary" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">Live</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 sm:gap-8 py-4">
        {/* Team A */}
        <div className="flex-1 text-center">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-2">
            <span className="text-2xl font-black text-primary">{match.teamA.charAt(0)}</span>
          </div>
          <p className="font-bold text-foreground text-sm truncate">{match.teamA}</p>
        </div>

        {/* Score */}
        <div className="text-center">
          <div className="flex items-center gap-3">
            <span className="text-4xl font-black text-foreground tabular-nums">{match.scoreA}</span>
            <span className="text-lg font-bold text-muted-foreground/50">:</span>
            <span className="text-4xl font-black text-foreground tabular-nums">{match.scoreB}</span>
          </div>
          {match.venue && (
            <p className="text-[10px] text-muted-foreground mt-2 flex items-center justify-center gap-1">
              <MapPin size={9} /> {match.venue}
            </p>
          )}
        </div>

        {/* Team B */}
        <div className="flex-1 text-center">
          <div className="w-14 h-14 rounded-2xl bg-accent/20 flex items-center justify-center mx-auto mb-2">
            <span className="text-2xl font-black text-accent-foreground">{match.teamB.charAt(0)}</span>
          </div>
          <p className="font-bold text-foreground text-sm truncate">{match.teamB}</p>
        </div>
      </div>
    </div>
  );
}

function CompactMatchCard({ match, variant }: { match: Match; variant: 'upcoming' | 'completed' }) {
  const dateStr = match.matchDate
    ? formatMatchDate(match.matchDate, 'MMM d, h:mm a')
    : '';

  return (
    <div className="rounded-xl border border-border bg-card p-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-foreground truncate">{match.teamA}</span>
          <span className="text-muted-foreground text-xs">vs</span>
          <span className="font-semibold text-foreground truncate">{match.teamB}</span>
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {match.matchTitle && (
            <span className="text-[10px] text-muted-foreground truncate">{match.matchTitle}</span>
          )}
          {dateStr && (
            <span className="text-[10px] text-muted-foreground flex items-center gap-0.5 shrink-0">
              <Clock size={9} /> {dateStr}
            </span>
          )}
        </div>
      </div>

      {variant === 'completed' ? (
        <div className="text-right shrink-0">
          <div className="text-sm font-bold tabular-nums text-foreground">
            {match.scoreA} - {match.scoreB}
          </div>
          {match.result && (
            <p className="text-[10px] text-primary font-medium truncate max-w-[120px]">{match.result}</p>
          )}
        </div>
      ) : (
        <span className="text-[10px] font-medium bg-muted text-muted-foreground px-2 py-1 rounded-full shrink-0">
          Upcoming
        </span>
      )}
    </div>
  );
}

function ScoreboardSkeleton() {
  return (
    <section className="py-12">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="h-8 w-56 bg-muted rounded-lg animate-pulse mb-6" />
        <div className="h-40 bg-muted rounded-2xl animate-pulse" />
      </div>
    </section>
  );
}
