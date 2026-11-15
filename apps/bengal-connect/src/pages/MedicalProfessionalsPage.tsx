import { useEffect, useMemo, useState } from 'react';
import { Stethoscope, Search, MapPin, LogIn } from 'lucide-react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { loginWithRedirect } from 'zitejs/auth';
import { getMedicalMembers, GetMedicalMembersOutputType } from 'zitejs/api';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';

type Member = GetMedicalMembersOutputType['members'][0];

export default function MedicalProfessionalsPage() {
  const { user, isLoading } = useAuth();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!user) return;
    getMedicalMembers({})
      .then(r => setMembers(r.members))
      .catch(e => setError(e?.message?.includes('Members only') ? 'This page is available to approved members only.' : 'Could not load members.'));
  }, [user]);

  const shown = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!members) return [];
    return s ? members.filter(m => `${m.fullName} ${m.profession} ${m.location}`.toLowerCase().includes(s)) : members;
  }, [members, q]);

  if (!isLoading && !user) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <Stethoscope className="mx-auto mb-4 text-primary" size={40} />
        <h1 className="text-xl font-bold mb-2">Members only</h1>
        <p className="text-sm text-muted-foreground mb-6">Please sign in to view medical professionals in the community.</p>
        <Button onClick={() => loginWithRedirect()}><LogIn size={16} className="mr-2" />Sign in</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex items-center gap-3 mb-1">
        <Stethoscope className="text-primary" size={28} />
        <h1 className="text-2xl font-bold">Medical Professionals</h1>
      </div>
      <p className="text-sm text-muted-foreground mb-6">Members of our community with a medical or healthcare background.</p>

      <div className="relative mb-6 max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, speciality, area…" className="pl-9" />
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : !members ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground py-10 text-center">No medical professionals found.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground mb-3">{shown.length} member{shown.length === 1 ? '' : 's'}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shown.map(m => <MemberCard key={m.id} m={m} />)}
          </div>
        </>
      )}
    </div>
  );
}

function MemberCard({ m }: { m: Member }) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card">
      {m.profilePhotoUrl ? (
        <img src={m.profilePhotoUrl} alt="" className="w-14 h-14 rounded-full object-cover shrink-0" />
      ) : (
        <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold shrink-0">
          {m.fullName.charAt(0)}
        </div>
      )}
      <div className="min-w-0">
        <p className="font-semibold truncate">{m.fullName}</p>
        <p className="text-sm text-primary truncate">{m.profession}</p>
        {m.location && <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><MapPin size={11} />{m.location}</p>}
      </div>
    </div>
  );
}
