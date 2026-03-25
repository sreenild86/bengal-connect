import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getMemberDirectory, getMemberProfile, getMyProfile } from 'zite-endpoints-sdk';
import type { GetMemberDirectoryOutputType, GetMemberProfileOutputType } from 'zite-endpoints-sdk';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  MapPin, Briefcase, Search, Users, Building2, Heart,
  CalendarDays, UserCircle2, ChevronRight, ArrowLeft, Ticket,
} from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';

type ListMember = GetMemberDirectoryOutputType['members'][0];
type FullMember = GetMemberProfileOutputType['member'];

function initials(name: string) {
  return name.split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

/* ── List item ── */
function MemberListItem({
  member, selected, onClick, isSelf,
}: { member: ListMember; selected: boolean; onClick: () => void; isSelf?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-3 text-left transition-colors rounded-xl ${
        selected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60 text-foreground'
      }`}
    >
      <Avatar className="w-10 h-10 shrink-0">
        <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
        <AvatarFallback className={`text-sm font-semibold ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
          {initials(member.fullName)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className={`font-medium text-sm truncate ${selected ? 'text-primary-foreground' : 'text-foreground'}`}>
          {member.fullName}
          {isSelf && (
            <span className={`ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full align-middle ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
              You
            </span>
          )}
        </p>
        {member.profession && (
          <p className={`text-xs truncate mt-0.5 ${selected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
            {member.profession}
          </p>
        )}
      </div>
      <ChevronRight size={14} className={selected ? 'text-primary-foreground/50' : 'text-muted-foreground/30'} />
    </button>
  );
}

/* ── Profile skeleton ── */
function ProfileSkeleton() {
  return (
    <div className="flex flex-col items-center gap-5 p-6 pt-8 animate-pulse">
      <Skeleton className="w-24 h-24 rounded-full" />
      <Skeleton className="h-6 w-44" />
      <Skeleton className="h-4 w-28" />
      <div className="w-full space-y-3 mt-2">
        {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
      </div>
    </div>
  );
}

/* ── Empty profile state (desktop only) ── */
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
    <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl border border-border bg-card">
      <span className="text-primary mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">{label}</p>
        <p className="text-sm text-foreground leading-relaxed">{value}</p>
      </div>
    </div>
  );
}

/* ── Full profile ── */
function MemberProfile({ member, onBack }: { member: FullMember; onBack?: () => void }) {
  return (
    <div className="overflow-y-auto h-full">
      {/* Mobile back button */}
      {onBack && (
        <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-sm border-b border-border px-4 py-3 md:hidden">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 -ml-1 text-sm">
            <ArrowLeft size={16} />
            Back to list
          </Button>
        </div>
      )}

      <div className="p-5 md:p-8 space-y-4 max-w-lg mx-auto">
        {/* Hero */}
        <div className="flex flex-col items-center text-center gap-3 pb-5 border-b border-border">
          <Avatar className="w-24 h-24 ring-4 ring-primary/20 shadow-md">
            <AvatarImage src={member.profilePhotoUrl} alt={member.fullName} className="object-cover" />
            <AvatarFallback className="text-3xl font-bold bg-primary/10 text-primary">
              {initials(member.fullName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-xl font-bold text-foreground leading-tight">{member.fullName}</h2>
            {member.profession && (
              <p className="text-muted-foreground text-sm mt-1 flex items-center justify-center gap-1.5">
                <Briefcase size={13} />
                {member.profession}
              </p>
            )}
          </div>
        </div>

        {/* Location details */}
        <div className="space-y-2.5">
          <InfoRow icon={<MapPin size={15} />} label="Hometown" value={member.hometown} />
          <InfoRow icon={<Building2 size={15} />} label="Neighbourhood in Bengaluru" value={member.neighborhoodInBengaluru} />
        </div>

        {/* About */}
        {member.aboutMe && (
          <div className="px-4 py-3.5 rounded-xl border border-border bg-card">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">About</p>
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{member.aboutMe}</p>
          </div>
        )}

        {/* Interests */}
        {member.interests.length > 0 && (
          <div className="px-4 py-3.5 rounded-xl border border-border bg-card">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <Heart size={11} />Interests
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

        {/* Event registrations count */}
        <div className="px-4 py-3.5 rounded-xl border border-border bg-card flex items-center gap-4">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 shrink-0">
            <Ticket size={18} className="text-primary" />
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-0.5">Events Registered</p>
            <p className="text-2xl font-bold text-foreground leading-none">
              {member.eventCount}
              <span className="text-sm font-normal text-muted-foreground ml-1.5">
                {member.eventCount === 1 ? 'event' : 'events'}
              </span>
            </p>
          </div>
        </div>

        {/* Joined */}
        {member.registeredAt && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground px-1 pb-2">
            <CalendarDays size={12} />
            Member since {new Date(member.registeredAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </p>
        )}
      </div>
    </div>
  );
}

/* ── Member list panel (shared between mobile & desktop) ── */
function MemberList({
  members, loading, loadingMore, total, search, selectedId, selfId,
  onSearch, onSelect, listRef, onScroll,
}: {
  members: ListMember[];
  loading: boolean;
  loadingMore: boolean;
  total: number;
  search: string;
  selectedId: string | null;
  selfId?: string;
  onSearch: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelect: (m: ListMember) => void;
  listRef: React.RefObject<HTMLDivElement>;
  onScroll: () => void;
}) {
  return (
    <div className="flex flex-col min-h-0 h-full">
      {/* Search */}
      <div className="p-3 border-b border-border shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={onSearch}
            placeholder="Search members…"
            className="pl-9 h-9 text-sm"
          />
        </div>
      </div>

      {/* List */}
      <div ref={listRef} className="flex-1 overflow-y-auto p-2" onScroll={onScroll}>
        {loading ? (
          <div className="space-y-1 p-1">
            {Array(10).fill(0).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="text-center py-14 text-muted-foreground">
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
                isSelf={m.id === selfId}
                onClick={() => onSelect(m)}
              />
            ))}
            {loadingMore && (
              <div className="flex justify-center py-4">
                <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ── Page ── */
export default function MemberDirectoryPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [memberStatus, setMemberStatus] = useState<string | undefined>(undefined);
  const [statusLoading, setStatusLoading] = useState(true);
  const [selfMemberId, setSelfMemberId] = useState<string | undefined>(undefined);
  const selfMemberIdRef = useRef<string | undefined>(undefined);
  const [members, setMembers] = useState<ListMember[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profile, setProfile] = useState<FullMember | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  // Mobile: 'list' or 'profile'
  const [mobileView, setMobileView] = useState<'list' | 'profile'>('list');
  const offsetRef = useRef(0);
  const searchRef = useRef('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [authLoading, user, loginWithRedirect]);

  // Fetch member status to gate access; also capture the Members-table record ID
  useEffect(() => {
    if (!user) return;
    if (user.role === 'Admin') { setMemberStatus('Approved'); setStatusLoading(false); return; }
    getMyProfile({})
      .then(p => {
        setMemberStatus(p.status);
        if (p.id) {
          setSelfMemberId(p.id);
          selfMemberIdRef.current = p.id;
        }
      })
      .catch(() => setMemberStatus(undefined))
      .finally(() => setStatusLoading(false));
  }, [user]);

  // Re-sort once selfMemberId arrives (in case directory loaded first)
  useEffect(() => {
    if (!selfMemberId) return;
    setMembers(prev => {
      if (prev.length === 0) return prev;
      const self = prev.find(m => m.id === selfMemberId);
      const rest = prev.filter(m => m.id !== selfMemberId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'en', { sensitivity: 'base' }));
      return self ? [self, ...rest] : rest;
    });
  }, [selfMemberId]);

  const sortWithSelfFirst = useCallback((list: ListMember[], replace: boolean, prev: ListMember[]) => {
    const selfId = selfMemberIdRef.current;
    if (replace) {
      const self = selfId ? list.find(m => m.id === selfId) : undefined;
      const rest = list.filter(m => m.id !== selfId).sort((a, b) =>
        a.fullName.localeCompare(b.fullName, 'en', { sensitivity: 'base' })
      );
      return self ? [self, ...rest] : rest;
    } else {
      // Load more: self is already pinned at top; just sort new items and append
      const selfAlreadyLoaded = selfId ? prev.some(m => m.id === selfId) : false;
      const newItems = list
        .filter(m => !selfAlreadyLoaded || m.id !== selfId)
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'en', { sensitivity: 'base' }));
      return [...prev, ...newItems];
    }
  }, []);

  const fetchPage = useCallback(async (q: string, offset: number, replace: boolean) => {
    if (!user) return;
    if (replace) setLoading(true); else setLoadingMore(true);
    try {
      const res = await getMemberDirectory({ search: q, offset });
      setMembers(prev => sortWithSelfFirst(res.members, replace, prev));
      setHasMore(res.hasMore);
      setTotal(res.total);
      offsetRef.current = offset + res.members.length;
    } catch {
      if (replace) setMembers([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [user, sortWithSelfFirst]);

  useEffect(() => {
    if (user) { offsetRef.current = 0; fetchPage('', 0, true); }
  }, [user, fetchPage]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    offsetRef.current = 0;
    setSelectedId(null);
    setProfile(null);
    setMobileView('list');
    fetchPage(q, 0, true);
  }, 350);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearch(q);
    searchRef.current = q;
    debouncedSearch(q);
  };

  const handleSelectMember = async (member: ListMember) => {
    if (selectedId === member.id) {
      setMobileView('profile');
      return;
    }
    setSelectedId(member.id);
    setLoadingProfile(true);
    setProfile(null);
    setMobileView('profile');
    try {
      const res = await getMemberProfile({ memberId: member.id });
      setProfile(res.member);
    } catch {
      setProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el || loadingMore || !hasMore) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
      fetchPage(searchRef.current, offsetRef.current, false);
    }
  };

  if (authLoading || !user || statusLoading) return null;

  // Not an approved member — show access denied
  if (memberStatus !== 'Approved') {
    return (
      <div className="min-h-[calc(100vh-64px)] flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center space-y-5">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto">
            <Users className="w-9 h-9 text-muted-foreground/40" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Members Only</h1>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              The Member Directory is exclusively available to approved BBB members.
              {memberStatus === 'Pending'
                ? ' Your registration is currently under review — you\'ll get access once approved.'
                : ' Please complete your BBB Registration to join the community.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {(!memberStatus || memberStatus === undefined) && (
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground text-sm font-medium px-5 py-2.5 hover:bg-primary/90 transition-colors"
              >
                Go to Registration Form
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-md border border-border bg-card text-foreground text-sm font-medium px-5 py-2.5 hover:bg-muted transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const listProps = {
    members, loading, loadingMore, total, search, selectedId,
    selfId: selfMemberId,
    onSearch: handleSearch,
    onSelect: handleSelectMember,
    listRef,
    onScroll: handleListScroll,
  };

  const profilePanel = loadingProfile
    ? <ProfileSkeleton />
    : profile
      ? <MemberProfile member={profile} onBack={() => setMobileView('list')} />
      : <EmptyProfile />;

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 64px)' }}>

      {/* Header */}
      <div className="border-b border-border bg-card px-4 md:px-6 py-3 md:py-4 shrink-0">
        <div className="flex items-center gap-3 max-w-7xl mx-auto">
          <Users className="w-5 h-5 md:w-6 md:h-6 text-primary shrink-0" />
          <div>
            <h1 className="text-lg md:text-xl font-bold text-foreground leading-tight">Member Directory</h1>
            <p className="text-xs text-muted-foreground hidden sm:block">Connect with fellow community members</p>
          </div>
        </div>
      </div>

      {/* ── Mobile layout (< md): single panel at a time ── */}
      <div className="flex flex-col flex-1 min-h-0 md:hidden">
        {mobileView === 'list' ? (
          <MemberList {...listProps} />
        ) : (
          <div className="flex-1 min-h-0 overflow-hidden">
            {profilePanel}
          </div>
        )}
      </div>

      {/* ── Desktop layout (≥ md): two panels side by side ── */}
      <div className="hidden md:flex flex-1 min-h-0 max-w-7xl mx-auto w-full">
        {/* Left panel */}
        <div className="w-72 lg:w-80 shrink-0 border-r border-border flex flex-col min-h-0">
          <MemberList {...listProps} />
        </div>

        {/* Right panel */}
        <div className="flex-1 min-w-0 bg-background overflow-hidden">
          {profilePanel}
        </div>
      </div>

    </div>
  );
}
