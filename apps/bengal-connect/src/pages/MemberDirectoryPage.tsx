import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getMemberDirectory, getMemberProfile } from 'zite-endpoints-sdk';
import type { GetMemberDirectoryOutputType, GetMemberProfileOutputType } from 'zite-endpoints-sdk';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { MapPin, Briefcase, Search, Users, Building2, Heart, CalendarDays, UserCircle2, ChevronRight } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';

type ListMember = GetMemberDirectoryOutputType['members'][0];
type FullMember = GetMemberProfileOutputType['member'];

function initials(name: string) {
  return name.split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

/* ── Left panel list item ── */
function MemberListItem({ member, selected, onClick }: { member: ListMember; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors rounded-xl ${
        selected
          ? 'bg-primary text-primary-foreground'
          : 'hover:bg-muted/60 text-foreground'
      }`}
    >
      <Avatar className="w-10 h-10 shrink-0">
        <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
        <AvatarFallback className={`text-sm font-semibold ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
          {initials(member.fullName)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className={`font-medium text-sm truncate ${selected ? 'text-primary-foreground' : 'text-foreground'}`}>{member.fullName}</p>
        {member.profession && (
          <p className={`text-xs truncate mt-0.5 ${selected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{member.profession}</p>
        )}
      </div>
      <ChevronRight size={14} className={selected ? 'text-primary-foreground/60' : 'text-muted-foreground/40'} />
    </button>
  );
}

/* ── Center panel skeleton ── */
function ProfileSkeleton() {
  return (
    <div className="flex flex-col items-center gap-6 p-8 animate-pulse">
      <Skeleton className="w-28 h-28 rounded-full" />
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-32" />
      <div className="w-full space-y-3 mt-4">
        {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
      </div>
    </div>
  );
}

/* ── Center panel: empty state ── */
function EmptyProfile() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-8">
      <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
        <UserCircle2 size={40} className="text-muted-foreground/30" />
      </div>
      <div>
        <p className="font-medium text-foreground">Select a member</p>
        <p className="text-sm text-muted-foreground mt-1">Choose someone from the list to view their profile</p>
      </div>
    </div>
  );
}

/* ── Info row ── */
function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 px-5 py-4 rounded-xl border border-border bg-card">
      <span className="text-primary mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">{label}</p>
        <p className="text-sm text-foreground leading-relaxed">{value}</p>
      </div>
    </div>
  );
}

/* ── Full profile panel ── */
function MemberProfile({ member }: { member: FullMember }) {
  return (
    <div className="overflow-y-auto h-full">
      <div className="p-6 md:p-8 space-y-6">
        {/* Hero */}
        <div className="flex flex-col items-center text-center gap-4 pb-6 border-b border-border">
          <Avatar className="w-28 h-28 ring-4 ring-primary/20 shadow-lg">
            <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
            <AvatarFallback className="text-3xl font-bold bg-primary/10 text-primary">
              {initials(member.fullName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-2xl font-bold text-foreground">{member.fullName}</h2>
            {member.profession && (
              <p className="text-muted-foreground mt-1 flex items-center justify-center gap-1.5">
                <Briefcase size={14} />
                {member.profession}
              </p>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="space-y-3">
          <InfoRow icon={<MapPin size={16} />} label="Hometown" value={member.hometown} />
          <InfoRow icon={<Building2 size={16} />} label="Neighbourhood in Bengaluru" value={member.neighborhoodInBengaluru} />
        </div>

        {/* About */}
        {member.aboutMe && (
          <div className="px-5 py-4 rounded-xl border border-border bg-card">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">About</p>
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{member.aboutMe}</p>
          </div>
        )}

        {/* Interests */}
        {member.interests.length > 0 && (
          <div className="px-5 py-4 rounded-xl border border-border bg-card">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <Heart size={12} />Interests
            </p>
            <div className="flex flex-wrap gap-2">
              {member.interests.map(interest => (
                <Badge key={interest} variant="secondary" className="text-xs px-2.5 py-1">
                  {interest}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Joined */}
        {member.registeredAt && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
            <CalendarDays size={13} />
            Member since {new Date(member.registeredAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Main page ── */
export default function MemberDirectoryPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [members, setMembers] = useState<ListMember[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profile, setProfile] = useState<FullMember | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const offsetRef = useRef(0);
  const searchRef = useRef('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [authLoading, user, loginWithRedirect]);

  const fetchPage = useCallback(async (q: string, offset: number, replace: boolean) => {
    if (!user) return;
    if (replace) setLoading(true); else setLoadingMore(true);
    try {
      const res = await getMemberDirectory({ search: q, offset });
      setMembers(prev => replace ? res.members : [...prev, ...res.members]);
      setHasMore(res.hasMore);
      setTotal(res.total);
      offsetRef.current = offset + res.members.length;
    } catch {
      if (replace) setMembers([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) { offsetRef.current = 0; fetchPage('', 0, true); }
  }, [user, fetchPage]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    offsetRef.current = 0;
    setSelectedId(null);
    setProfile(null);
    fetchPage(q, 0, true);
  }, 350);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearch(q);
    searchRef.current = q;
    debouncedSearch(q);
  };

  const handleSelectMember = async (member: ListMember) => {
    if (selectedId === member.id) return;
    setSelectedId(member.id);
    setLoadingProfile(true);
    setProfile(null);
    try {
      const res = await getMemberProfile({ memberId: member.id });
      setProfile(res.member);
    } catch {
      setProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  };

  // Infinite scroll in list
  const handleListScroll = () => {
    const el = listRef.current;
    if (!el || loadingMore || !hasMore) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
      fetchPage(searchRef.current, offsetRef.current, false);
    }
  };

  if (authLoading || !user) return null;

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col">
      {/* Top header */}
      <div className="border-b border-border bg-card px-6 py-4 shrink-0">
        <div className="flex items-center gap-3 max-w-7xl mx-auto">
          <Users className="w-6 h-6 text-primary shrink-0" />
          <div>
            <h1 className="text-xl font-bold text-foreground leading-tight">Member Directory</h1>
            <p className="text-xs text-muted-foreground">Connect with fellow community members</p>
          </div>
        </div>
      </div>

      {/* Two-panel body */}
      <div className="flex flex-1 min-h-0 max-w-7xl mx-auto w-full">

        {/* Left: searchable list */}
        <div className="w-72 md:w-80 shrink-0 border-r border-border flex flex-col min-h-0">
          {/* Search box */}
          <div className="p-3 border-b border-border shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={handleSearch}
                placeholder="Search members…"
                className="pl-9 h-9 text-sm"
              />
            </div>
            {!loading && (
              <p className="text-xs text-muted-foreground mt-2 px-1">
                {total} member{total !== 1 ? 's' : ''}
              </p>
            )}
          </div>

          {/* Scrollable list */}
          <div ref={listRef} className="flex-1 overflow-y-auto p-2" onScroll={handleListScroll}>
            {loading ? (
              <div className="space-y-1 p-2">
                {Array(10).fill(0).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2">
                    <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : members.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No members found</p>
              </div>
            ) : (
              <>
                {members.map(m => (
                  <MemberListItem
                    key={m.id}
                    member={m}
                    selected={selectedId === m.id}
                    onClick={() => handleSelectMember(m)}
                  />
                ))}
                {loadingMore && (
                  <div className="flex items-center justify-center py-4">
                    <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: profile panel */}
        <div className="flex-1 min-w-0 bg-background">
          {loadingProfile ? (
            <ProfileSkeleton />
          ) : profile ? (
            <MemberProfile member={profile} />
          ) : (
            <EmptyProfile />
          )}
        </div>
      </div>
    </div>
  );
}
