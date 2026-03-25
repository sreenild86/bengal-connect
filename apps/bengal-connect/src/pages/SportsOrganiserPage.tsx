import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getTournaments, getSports } from 'zite-endpoints-sdk';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Settings, Medal, BookOpen, CheckCircle2, BarChart3 } from 'lucide-react';
import SportsManagerPanel from '@/components/sports/SportsManagerPanel';
import TournamentsManagerPanel from '@/components/sports/TournamentsManagerPanel';
import SportsRulesPanel from '@/components/sports/SportsRulesPanel';
import DetailedScoreboardPanel from '@/components/sports/DetailedScoreboardPanel';
import BudgetExpensesPanel from '@/components/BudgetExpensesPanel';
import { IndianRupee } from 'lucide-react';

type TabId = 'tournaments' | 'rules' | 'sports' | 'scoreboard' | 'budget';

const TABS: { id: TabId; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
  { id: 'tournaments', label: 'Tournaments', icon: <Trophy size={14} /> },
  { id: 'scoreboard', label: 'Detailed Scoreboard', icon: <BarChart3 size={14} /> },
  { id: 'rules', label: 'Sport Rules', icon: <BookOpen size={14} /> },
  { id: 'sports', label: 'Manage Sports', icon: <Medal size={14} />, adminOnly: true },
  { id: 'budget', label: 'Budget & Expenses', icon: <IndianRupee size={14} />, adminOnly: true },
];

export default function SportsOrganiserPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('tournaments');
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
  const visibleTabs = TABS.filter(t => !t.adminOnly || isAdmin);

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
        <StatCard icon={<Trophy size={18} className="text-primary" />} label="Tournaments" value={stats.totalTournaments} bg="bg-primary/10" />
        <StatCard icon={<CheckCircle2 size={18} className="text-green-600" />} label="Active" value={stats.activeTournaments} bg="bg-green-100" />
        <StatCard icon={<Medal size={18} className="text-accent-foreground" />} label="Sports" value={stats.totalSports} bg="bg-accent/20" />
      </div>

      {/* Tab Selector Dropdown */}
      <div className="mb-6">
        <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Navigate to</label>
        <Select value={activeTab} onValueChange={v => setActiveTab(v as TabId)}>
          <SelectTrigger className="w-full sm:w-[280px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {visibleTabs.map(t => (
              <SelectItem key={t.id} value={t.id}>
                <span className="flex items-center gap-2">{t.icon} {t.label}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Section title */}
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
        {visibleTabs.find(t => t.id === activeTab)?.icon}
        <h2 className="text-lg font-semibold text-foreground">
          {visibleTabs.find(t => t.id === activeTab)?.label}
        </h2>
      </div>

      {/* Tab Content */}
      {activeTab === 'tournaments' && <TournamentsManagerPanel isAdmin={isAdmin} />}
      {activeTab === 'scoreboard' && <DetailedScoreboardPanel />}
      {activeTab === 'rules' && <SportsRulesPanel isAdmin={isAdmin} />}
      {activeTab === 'sports' && isAdmin && <SportsManagerPanel />}
      {activeTab === 'budget' && isAdmin && <BudgetExpensesPanel filter="sports" isAdmin={isAdmin} />}
    </div>
  );
}

function StatCard({ icon, label, value, bg }: { icon: React.ReactNode; label: string; value: number; bg: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg ${bg} flex items-center justify-center`}>{icon}</div>
      <div>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
