import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getMemberDirectory, GetMemberDirectoryOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MapPin, Briefcase, Search, Users } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';

type Member = GetMemberDirectoryOutputType['members'][0];

function MemberCard({ member }: { member: Member }) {
  const initials = member.fullName
    .split(' ')
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col items-center text-center gap-3 shadow-sm hover:shadow-md transition-shadow duration-200">
      <Avatar className="w-20 h-20 ring-2 ring-primary/20">
        <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
        <AvatarFallback className="text-xl font-semibold bg-primary/10 text-primary">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="space-y-1 w-full">
        <h3 className="font-semibold text-foreground text-base leading-tight line-clamp-2">
          {member.fullName}
        </h3>
        {member.hometown && (
          <div className="flex items-center justify-center gap-1 text-muted-foreground text-sm">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="line-clamp-1">{member.hometown}</span>
          </div>
        )}
        {member.profession && (
          <div className="flex items-center justify-center gap-1 text-muted-foreground text-sm">
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span className="line-clamp-1">{member.profession}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col items-center gap-3">
      <Skeleton className="w-20 h-20 rounded-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/2" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}

export default function MemberDirectoryPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      loginWithRedirect({ redirectUrl: window.location.href });
    }
  }, [authLoading, user, loginWithRedirect]);

  const fetchMembers = useCallback(async (q: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await getMemberDirectory({ search: q });
      setMembers(res.members);
    } catch {
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) fetchMembers('');
  }, [user, fetchMembers]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    fetchMembers(q);
  }, 350);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    debouncedSearch(e.target.value);
  };

  if (authLoading || !user) return null;

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Users className="w-7 h-7 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Member Directory</h1>
        </div>
        <p className="text-muted-foreground">
          Connect with fellow community members from across Bengaluru and beyond.
        </p>
      </div>

      {/* Search */}
      <div className="relative mb-8 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={handleSearch}
          placeholder="Search by name, hometown, or profession…"
          className="pl-10"
        />
      </div>

      {/* Count */}
      {!loading && (
        <p className="text-sm text-muted-foreground mb-5">
          {members.length} member{members.length !== 1 ? 's' : ''} found
        </p>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : members.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Users className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium">No members found</p>
          {search && <p className="text-sm mt-1">Try a different search term.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {members.map(m => <MemberCard key={m.id} member={m} />)}
        </div>
      )}
    </div>
  );
}
