import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Settings, Medal, BookOpen } from 'lucide-react';
import SportsManagerPanel from '@/components/sports/SportsManagerPanel';
import TournamentsManagerPanel from '@/components/sports/TournamentsManagerPanel';
import SportsRulesPanel from '@/components/sports/SportsRulesPanel';

export default function SportsOrganiserPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  if (isLoading || !user) return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {[1,2,3].map(i => <Skeleton key={i} className="h-32 rounded-xl mb-4" />)}
    </div>
  );

  const isAdmin = user.role === 'Admin' || user.role === 'Super Admin';

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-accent text-primary-foreground px-4 py-1.5 rounded-full text-xs font-semibold mb-3">
          <Settings size={13} /> Organiser Dashboard
        </div>
        <h1 className="text-2xl font-bold text-foreground">Sports Management</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage sports, tournaments, teams, fixtures, and participants</p>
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
