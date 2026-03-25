import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getTournaments, getSports } from 'zite-endpoints-sdk';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Settings, Medal, BookOpen, Users, CheckCircle2, Clock } from 'lucide-react';
import SportsManagerPanel from '@/components/sports/SportsManagerPanel';
import TournamentsManagerPanel from '@/components/sports/TournamentsManagerPanel';
import SportsRulesPanel from '@/components/sports/SportsRulesPanel';

export default function SportsOrganiserPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [stats, setStats] = useState({ totalTournaments: 0, activeTournaments: 0, totalSports: 0 });

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      getTournaments({ includeAll: true }),
      getSports({}),
    ]).then(([t, s]) => {
      const active = t.tournaments.filter(x => x.status === 'Registration Open' || x.status === 'In Progress').length;
      setStats({ totalTournaments: t.tournaments.length, activeTournaments: active, totalSports: s.sports.length });
    }).catch(() => {});
  }, [user]);

  if (isLoading || !user) return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-xl mb-4" />)}
    </div>
  );

  const isAdmin = user.role === 'Admin' || user.role === 'Super Admin';

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-accent text-primary-foreground px-4 py-1.5 rounded-full text-xs font-semibold mb-3">
          <Settings size={13} /> Organiser Dashboard
        </div>
        <h1 className="text-2xl font-bold text-foreground">Sports Management</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage sports, tournaments, teams, fixtures, and participants</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Trophy size={18} className="text-primary" />
          </div>
          <div>
            <p className="text-2xl font-bold text-foreground">{stats.totalTournaments}</p>
            <p className="text-xs text-muted-foreground">Tournaments</p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
            <CheckCircle2 size={18} className="text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-foreground">{stats.activeTournaments}</p>
            <p className="text-xs text-muted-foreground">Active</p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center">
            <Medal size={18} className="text-accent-foreground" />
          </div>
          <div>
            <p className="text-2xl font-bold text-foreground">{stats.totalSports}</p>
            <p className="text-xs text-muted-foreground">Sports</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="tournaments">
        <TabsList className="mb-4 flex-wrap h-auto gap-1">
          <TabsTrigger value="tournaments" className="gap-1.5"><Trophy size={13} /> Tournaments</TabsTrigger>
          <TabsTrigger value="rules" className="gap-1.5"><BookOpen size={13} /> Sport Rules</TabsTrigger>
          {isAdmin && <TabsTrigger value="sports" className="gap-1.5"><Medal size={13} /> Manage Sports</TabsTrigger>}
        </TabsList>
        <TabsContent value="tournaments">
          <TournamentsManagerPanel isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="rules">
          <SportsRulesPanel isAdmin={isAdmin} />
        </TabsContent>
        {isAdmin && (
          <TabsContent value="sports">
            <SportsManagerPanel />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
