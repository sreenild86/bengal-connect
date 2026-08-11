import { useEffect, useState } from 'react';
import { getTournamentDetails } from 'zitejs/api';
import type { GetTournamentDetailsOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Trophy, Calendar, MapPin, Users, Swords, Medal, Clock, BookOpen } from 'lucide-react';
import { Markdown } from '@project/components/markdown';
import { format } from 'date-fns';

function formatMatchDate(isoStr: string, fmt: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
  return format(local, fmt);
}

type Details = GetTournamentDetailsOutputType;

export default function TournamentDetailView({ tournamentId, isLoggedIn }: { tournamentId: string; isLoggedIn: boolean }) {
  const [data, setData] = useState<Details | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTournamentDetails({ tournamentId }).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) return <div className="space-y-4">{[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>;
  if (!data) return <div className="text-center py-12 text-muted-foreground">Tournament not found</div>;

  const { tournament: t, teams, fixtures, approvedParticipants, rules } = data;
  const statusColor: Record<string, string> = {
    'Registration Open': 'bg-green-100 text-green-700',
    'In Progress': 'bg-blue-100 text-blue-700',
    'Completed': 'bg-muted text-muted-foreground',
  };

  return (
    <div>
      {/* Header */}
      <div className="rounded-2xl border border-border bg-gradient-to-br from-primary/5 via-card to-accent/5 p-6 mb-6">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-4xl">{t.sportEmoji}</span>
          <div>
            <h1 className="text-2xl font-bold text-foreground">{t.tournamentName}</h1>
            <p className="text-sm text-primary font-medium">{t.sportName} · {t.month} {t.year}</p>
          </div>
          <span className={`ml-auto text-xs px-3 py-1.5 rounded-full font-semibold ${statusColor[t.status] ?? 'bg-muted text-muted-foreground'}`}>
            {t.status}
          </span>
        </div>
        {t.description && <p className="text-sm text-muted-foreground mb-3">{t.description}</p>}
        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          {t.venue && <span className="flex items-center gap-1"><MapPin size={12} /> {t.venue}</span>}
          {t.startDate && <span className="flex items-center gap-1"><Calendar size={12} /> {format(new Date(t.startDate), 'MMM d, yyyy')}{t.endDate ? ` – ${format(new Date(t.endDate), 'MMM d, yyyy')}` : ''}</span>}
          <span className="flex items-center gap-1"><Users size={12} /> {approvedParticipants.length} players</span>
          <span className="flex items-center gap-1"><Trophy size={12} /> {teams.length} teams</span>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="fixtures">
        <TabsList className="mb-4">
          <TabsTrigger value="fixtures" className="gap-1.5"><Swords size={13} /> Fixtures ({fixtures.length})</TabsTrigger>
          <TabsTrigger value="teams" className="gap-1.5"><Medal size={13} /> Teams ({teams.length})</TabsTrigger>
          <TabsTrigger value="players" className="gap-1.5"><Users size={13} /> Players ({approvedParticipants.length})</TabsTrigger>
          {rules && <TabsTrigger value="rules" className="gap-1.5"><BookOpen size={13} /> Rules</TabsTrigger>}
        </TabsList>

        <TabsContent value="fixtures">
          {fixtures.length === 0 ? (
            <EmptyState icon={<Swords size={36} />} text="No fixtures scheduled yet" />
          ) : (
            <div className="space-y-3">
              {fixtures.map(f => (
                <div key={f.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-muted-foreground font-mono">Match #{f.matchNumber}</span>
                    <FixtureStatus status={f.status} />
                  </div>
                  <div className="flex items-center justify-center gap-4">
                    <div className="text-right flex-1">
                      <p className="font-bold text-foreground">{f.teamA}</p>
                      {f.scoreA && <p className="text-2xl font-black text-primary">{f.scoreA}</p>}
                    </div>
                    <span className="text-xs text-muted-foreground font-semibold bg-muted px-3 py-1 rounded-full">VS</span>
                    <div className="text-left flex-1">
                      <p className="font-bold text-foreground">{f.teamB}</p>
                      {f.scoreB && <p className="text-2xl font-black text-primary">{f.scoreB}</p>}
                    </div>
                  </div>
                  {f.result && <p className="text-center text-xs text-primary font-semibold mt-2">{f.result}</p>}
                  <div className="flex justify-center gap-4 mt-2 text-xs text-muted-foreground">
                    {f.matchDate && <span className="flex items-center gap-1"><Calendar size={10} /> {formatMatchDate(f.matchDate, 'MMM d, h:mm a')}</span>}
                    {f.venue && <span className="flex items-center gap-1"><MapPin size={10} /> {f.venue}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="teams">
          {teams.length === 0 ? (
            <EmptyState icon={<Medal size={36} />} text="No teams created yet" />
          ) : (
            <div className="rounded-xl border border-border overflow-hidden bg-card">
              {/* Desktop table */}
              <div className="hidden sm:block">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-foreground">#</th>
                      <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-foreground">Team</th>
                      <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wide text-foreground">Captain</th>
                      <th className="px-4 py-3 text-center font-semibold text-xs uppercase tracking-wide text-foreground">W</th>
                      <th className="px-4 py-3 text-center font-semibold text-xs uppercase tracking-wide text-foreground">D</th>
                      <th className="px-4 py-3 text-center font-semibold text-xs uppercase tracking-wide text-foreground">L</th>
                      <th className="px-4 py-3 text-center font-semibold text-xs uppercase tracking-wide text-foreground">Goals <span className="normal-case font-normal text-muted-foreground">(GF-GA = GD)</span></th>
                      <th className="px-4 py-3 text-center font-semibold text-xs uppercase tracking-wide text-foreground">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teams.map((tm, i) => {
                      const gd = tm.goalsFor - tm.goalsAgainst;
                      return (
                      <tr key={tm.id} className={`border-t border-border ${i === 0 ? 'bg-primary/5' : ''}`}>
                        <td className="px-4 py-3 font-medium">{i + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{tm.teamName}</p>
                          {tm.playerNames && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{tm.playerNames}</p>}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{tm.captain || '—'}</td>
                        <td className="px-4 py-3 text-center font-medium text-green-600">{tm.wins}</td>
                        <td className="px-4 py-3 text-center font-medium text-muted-foreground">{tm.draws}</td>
                        <td className="px-4 py-3 text-center font-medium text-red-500">{tm.losses}</td>
                        <td className="px-4 py-3 text-center tabular-nums">
                          <span>{tm.goalsFor}-{tm.goalsAgainst}</span>
                          <span className={`ml-1 font-semibold ${gd > 0 ? 'text-green-600' : gd < 0 ? 'text-red-500' : 'text-muted-foreground'}`}>= {gd > 0 ? `+${gd}` : gd}</span>
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-primary">{tm.points}</td>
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
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-medium text-muted-foreground shrink-0">{i + 1}.</span>
                          <p className="font-semibold text-foreground text-sm truncate">{tm.teamName}</p>
                        </div>
                        <span className="font-black text-primary text-xl tabular-nums shrink-0 ml-2">{tm.points}<span className="text-[10px] font-semibold text-muted-foreground ml-0.5">pts</span></span>
                      </div>
                      {tm.captain && <p className="text-[10px] text-muted-foreground mb-1 ml-5">C: {tm.captain}</p>}
                      {tm.playerNames && <p className="text-[10px] text-muted-foreground mb-1.5 ml-5 line-clamp-1">{tm.playerNames}</p>}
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
          )}
        </TabsContent>

        <TabsContent value="players">
          {approvedParticipants.length === 0 ? (
            <EmptyState icon={<Users size={36} />} text="No approved players yet" />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {approvedParticipants.map(p => (
                <div key={p.id} className="rounded-xl border border-border bg-card p-3 text-center">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent mx-auto flex items-center justify-center text-primary-foreground font-bold text-lg mb-2">
                    {p.memberName.charAt(0).toUpperCase()}
                  </div>
                  <p className="text-sm font-medium text-foreground truncate">{p.memberName}</p>
                  {p.assignedTeam && <p className="text-xs text-primary mt-0.5">{p.assignedTeam}</p>}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {rules && (
          <TabsContent value="rules">
            <div className="rounded-xl border border-border bg-card p-6 prose prose-sm max-w-none dark:prose-invert">
              <Markdown>{rules}</Markdown>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function FixtureStatus({ status }: { status: string }) {
  if (status === 'Live') return <span className="flex items-center gap-1 text-xs font-semibold text-red-500 animate-pulse"><span className="w-2 h-2 rounded-full bg-red-500" /> LIVE</span>;
  if (status === 'Completed') return <span className="text-xs font-medium text-muted-foreground">Completed</span>;
  return <span className="flex items-center gap-1 text-xs text-blue-500 font-medium"><Clock size={10} /> Upcoming</span>;
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
      <div className="mx-auto mb-3 opacity-30">{icon}</div>
      <p>{text}</p>
    </div>
  );
}
