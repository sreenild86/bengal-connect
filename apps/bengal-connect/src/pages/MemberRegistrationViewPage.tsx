import { useEffect, useState } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { mrvGetRecentMembers } from 'zitejs/api';
import type { MrvGetRecentMembersOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { Input } from '@project/components/ui/input';
import { Badge } from '@project/components/ui/badge';
import { Search, Users, Phone, ShieldCheck, CalendarDays } from 'lucide-react';
import { format, parseISO } from 'date-fns';

type Member = MrvGetRecentMembersOutputType['members'][0];

export default function MemberRegistrationViewPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (authLoading || !user) return;
    setLoading(true);
    mrvGetRecentMembers({})
      .then(res => { setMembers(res.members); setError(''); })
      .catch(err => setError(err?.message ?? 'Access denied'))
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  const filtered = members.filter(m => {
    const q = search.toLowerCase();
    return m.fullName.toLowerCase().includes(q) || m.phone.includes(q) || m.joinedAs.toLowerCase().includes(q);
  });

  if (authLoading) return null;

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Please sign in to access this page.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="text-5xl">🔒</div>
        <h2 className="text-lg font-bold text-foreground">Access Denied</h2>
        <p className="text-muted-foreground text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Users size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Member Registration View</h1>
          <p className="text-xs text-muted-foreground">Last 1 month — Approved members (read-only)</p>
        </div>
      </div>

      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, phone, or member version…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center gap-2">
          <Users size={40} className="text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">
            {members.length === 0 ? 'No approved members in the last 1 month.' : 'No results match your search.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <Badge variant="secondary" className="text-xs">
              {filtered.length} member{filtered.length !== 1 ? 's' : ''}
            </Badge>
          </div>
          <div className="space-y-2">
            {filtered.map(m => (
              <Card key={m.id} className="hover:border-primary/30 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="font-semibold text-foreground truncate">{m.fullName || '—'}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Phone size={13} />
                          {m.phone || '—'}
                        </span>
                        {m.registeredAt && (
                          <span className="flex items-center gap-1.5">
                            <CalendarDays size={13} />
                            {format(parseISO(m.registeredAt), 'dd MMM yyyy')}
                          </span>
                        )}
                      </div>
                    </div>
                    {m.joinedAs && (
                      <Badge variant="outline" className="shrink-0 text-xs flex items-center gap-1">
                        <ShieldCheck size={12} />
                        {m.joinedAs}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
