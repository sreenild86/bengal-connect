import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { matchLabGetMyState } from 'zitejs/api';
import type { MatchLabGetMyStateOutputType } from 'zitejs/api';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Skeleton } from '@project/components/ui/skeleton';
import { Button } from '@project/components/ui/button';
import ProfileForm from '@/components/matchlab/ProfileForm';
import MatchCard from '@/components/matchlab/MatchCard';
import WallTab from '@/components/matchlab/WallTab';

const REASON: Record<string, string> = {
  'not-member': 'Register as a Bongo Buddies member to join the Match Lab.',
  'not-approved': 'Your membership needs to be approved before you can join.',
  'not-opted-in': 'Match Lab is for members who chose "Yes" for "Want to participate in match-making fun" in their registration.',
  'gender': 'Match Lab is available to members whose registration gender is Male, Female or Non-binary / Third gender.',
};

function Hero() {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-primary/15 via-accent/30 to-background border border-border p-6 sm:p-8 mb-6">
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">Members only · Admin curated</p>
      <h1 className="text-3xl sm:text-4xl font-bold mt-1">Bongo Buddies Fun Match Lab 💞</h1>
      <p className="text-muted-foreground mt-2 max-w-2xl">Up to 3 hand-reviewed matches each week, private accept/reject, and a guided 3-week journey — icebreakers, a shared activity, then your call.</p>
    </div>
  );
}

export default function MatchLabPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [state, setState] = useState<MatchLabGetMyStateOutputType | null>(null);
  const [tab, setTab] = useState('matches');
  const load = useCallback(() => { matchLabGetMyState({}).then(setState).catch(() => setState(null)); }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  if (!isLoading && !user) {
    return <div className="container mx-auto px-4 py-16 text-center space-y-4"><Hero /><Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>Sign in to continue</Button></div>;
  }
  if (!state) return <div className="container mx-auto px-4 py-8 max-w-4xl space-y-4"><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-64 rounded-2xl" /></div>;

  if (!state.eligible) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl"><Hero />
        <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-3">
          <p className="text-4xl">🔒</p><p className="text-muted-foreground">{REASON[state.reason ?? ''] ?? 'You are not eligible yet.'}</p>
          <Button asChild variant="outline"><Link to="/profile">Go to my profile</Link></Button>
        </div>
      </div>
    );
  }

  const needsProfile = !state.profile;
  const current = needsProfile ? 'profile' : tab;
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl"><Hero />
      {needsProfile && <p className="mb-4 text-sm rounded-xl bg-primary/10 text-primary px-4 py-3">Step 1: fill in your Match Lab profile. Only your display name and the details you choose are ever shown.</p>}
      <Tabs value={current} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="matches" disabled={needsProfile}>My matches</TabsTrigger>
          <TabsTrigger value="profile">My profile</TabsTrigger>
          <TabsTrigger value="wall" disabled={needsProfile}>Fun Matches wall</TabsTrigger>
        </TabsList>
        <TabsContent value="matches" className="space-y-4">
          {state.matches.length === 0
            ? <p className="text-center text-muted-foreground py-16">No matches yet — admins share new curated matches each week. ✨</p>
            : state.matches.map(m => <MatchCard key={m.id} match={m} prompts={state.prompts} onChange={load} />)}
        </TabsContent>
        <TabsContent value="profile"><ProfileForm state={state} onSaved={() => { load(); setTab('matches'); }} /></TabsContent>
        <TabsContent value="wall"><WallTab /></TabsContent>
      </Tabs>
    </div>
  );
}
