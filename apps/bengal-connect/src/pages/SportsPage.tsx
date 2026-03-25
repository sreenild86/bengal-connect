import { useEffect, useState, useMemo } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getSports, getTournaments, getTournamentDetails, joinTournament, getMyTournamentStatus } from 'zite-endpoints-sdk';
import type { GetSportsOutputType, GetTournamentsOutputType, GetTournamentDetailsOutputType, GetMyTournamentStatusOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Trophy, Calendar, MapPin, Users, ChevronRight, Ticket, Clock, CheckCircle2, XCircle, Shield } from 'lucide-react';
import TournamentDetailView from '@/components/sports/TournamentDetailView';
import MyParticipationsPanel from '@/components/sports/MyParticipationsPanel';

type Sport = GetSportsOutputType['sports'][0];
type Tournament = GetTournamentsOutputType['tournaments'][0];

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function SportsPage() {
  const { user } = useAuth();
  const [sports, setSports] = useState<Sport[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSport, setSelectedSport] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [viewingTournament, setViewingTournament] = useState<string | null>(null);
  const [showMyParticipations, setShowMyParticipations] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);
  const [myRegistrations, setMyRegistrations] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      getSports({}),
      getTournaments({ year: Number(selectedYear) }),
    ]).then(([s, t]) => {
      setSports(s.sports);
      setTournaments(t.tournaments);
    }).finally(() => setLoading(false));
  }, [selectedYear]);

  useEffect(() => {
    if (user) {
      getMyTournamentStatus({}).then(r => {
        setMyRegistrations(new Set(r.participations.map(p => p.tournamentId)));
      }).catch(() => {});
    }
  }, [user]);

  const filtered = useMemo(() => {
    return tournaments.filter(t => {
      if (selectedSport !== 'all' && t.sportId !== selectedSport) return false;
      if (selectedMonth !== 'all' && t.month !== selectedMonth) return false;
      return true;
    });
  }, [tournaments, selectedSport, selectedMonth]);

  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 1, y, y + 1];
  }, []);

  const handleJoin = async (tournamentId: string) => {
    setJoining(tournamentId);
    try {
      await joinTournament({ tournamentId });
      toast.success('Registration submitted! Awaiting organiser approval.');
      setMyRegistrations(prev => new Set([...prev, tournamentId]));
    } catch (e: any) {
      toast.error(e.message || 'Failed to register');
    } finally {
      setJoining(null);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <Skeleton className="h-12 w-64 mb-6" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="h-48 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (viewingTournament) {
    return (
      <div className="container mx-auto px-4 py-6 max-w-5xl">
        <Button variant="ghost" className="mb-4 gap-1.5" onClick={() => setViewingTournament(null)}>
          ← Back to Tournaments
        </Button>
        <TournamentDetailView tournamentId={viewingTournament} isLoggedIn={!!user} />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary via-accent to-secondary text-primary-foreground px-5 py-2 rounded-full text-sm font-semibold mb-3">
            <Trophy size={16} /> Sports Arena
          </div>
          <h1 className="text-3xl font-bold text-foreground">Community Tournaments</h1>
          <p className="text-muted-foreground mt-1">Compete, cheer, and celebrate sportsmanship</p>
        </div>
        {user && (
          <Button variant="outline" className="gap-1.5" onClick={() => setShowMyParticipations(true)}>
            <Ticket size={14} /> My Participations
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <Select value={selectedSport} onValueChange={setSelectedSport}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Sports" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sports</SelectItem>
            {sports.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.emoji} {s.sportName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={selectedMonth} onValueChange={setSelectedMonth}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="All Months" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Months</SelectItem>
            {MONTHS.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Sport tabs */}
      {sports.length > 0 && (
        <Tabs value={selectedSport} onValueChange={setSelectedSport} className="mb-6">
          <TabsList className="flex-wrap h-auto gap-1 bg-muted/50 p-1">
            <TabsTrigger value="all" className="gap-1">🏅 All</TabsTrigger>
            {sports.map(s => (
              <TabsTrigger key={s.id} value={s.id} className="gap-1">{s.emoji} {s.sportName}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {/* Tournament Cards */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border rounded-2xl">
          <Trophy size={48} className="mx-auto text-muted-foreground/30 mb-3" />
          <p className="text-muted-foreground font-medium">No tournaments found</p>
          <p className="text-sm text-muted-foreground mt-1">Try a different filter or check back later</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map(t => (
            <TournamentCard
              key={t.id}
              tournament={t}
              isLoggedIn={!!user}
              isRegistered={myRegistrations.has(t.id)}
              onView={() => setViewingTournament(t.id)}
              onJoin={() => handleJoin(t.id)}
              joining={joining === t.id}
            />
          ))}
        </div>
      )}

      {/* My Participations Dialog */}
      {showMyParticipations && (
        <Dialog open onOpenChange={o => !o && setShowMyParticipations(false)}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Ticket size={18} /> My Tournament Participations</DialogTitle></DialogHeader>
            <MyParticipationsPanel onViewTournament={(id) => { setShowMyParticipations(false); setViewingTournament(id); }} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function TournamentCard({ tournament: t, isLoggedIn, isRegistered, onView, onJoin, joining }: {
  tournament: Tournament; isLoggedIn: boolean; isRegistered: boolean;
  onView: () => void; onJoin: () => void; joining: boolean;
}) {
  const statusColor: Record<string, string> = {
    'Registration Open': 'bg-green-100 text-green-700 border-green-200',
    'Registration Closed': 'bg-orange-100 text-orange-700 border-orange-200',
    'In Progress': 'bg-blue-100 text-blue-700 border-blue-200',
    'Completed': 'bg-muted text-muted-foreground border-border',
  };

  return (
    <div className="group rounded-2xl border border-border bg-card hover:border-primary/40 hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col">
      {/* Sport badge header */}
      <div className="px-4 pt-4 pb-3 bg-gradient-to-br from-primary/5 to-accent/5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-2xl">{t.sportEmoji}</span>
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${statusColor[t.status] ?? 'bg-muted text-muted-foreground border-border'}`}>
            {t.status}
          </span>
        </div>
        <h3 className="font-bold text-foreground leading-tight">{t.tournamentName}</h3>
        <p className="text-xs text-primary font-medium mt-0.5">{t.sportName}</p>
      </div>

      <div className="px-4 py-3 flex-1 flex flex-col">
        <div className="space-y-1.5 text-xs text-muted-foreground flex-1">
          <div className="flex items-center gap-1.5"><Calendar size={12} /> {t.month} {t.year}</div>
          {t.venue && <div className="flex items-center gap-1.5"><MapPin size={12} /> {t.venue}</div>}
          <div className="flex items-center gap-1.5"><Users size={12} /> {t.participantCount} participants · {t.teamCount} teams</div>
          {t.organiserName && <div className="flex items-center gap-1.5"><Shield size={12} /> Organised by {t.organiserName}</div>}
        </div>

        <div className="flex gap-2 mt-3 pt-3 border-t border-border">
          <Button variant="outline" size="sm" className="flex-1 gap-1" onClick={onView}>
            View <ChevronRight size={12} />
          </Button>
          {isLoggedIn && t.status === 'Registration Open' && !isRegistered && (
            <Button size="sm" className="flex-1 gap-1" onClick={onJoin} disabled={joining}>
              {joining ? 'Registering…' : 'Register'}
            </Button>
          )}
          {isRegistered && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-medium px-2">
              <CheckCircle2 size={12} /> Registered
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
