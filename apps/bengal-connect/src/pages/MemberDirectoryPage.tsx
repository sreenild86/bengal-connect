import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getMemberDirectory, getMemberProfile, getMyProfile, getPageChatMembers } from 'zitejs/api';
import type { GetMemberDirectoryOutputType, GetMemberProfileOutputType } from 'zitejs/api';
import { Link } from 'react-router-dom';
import { Input } from '@project/components/ui/input';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@project/components/ui/avatar';
import { Badge } from '@project/components/ui/badge';
import {
  MapPin, Briefcase, Search, Users, Building2, Heart,
  CalendarDays, UserCircle2, ChevronRight, ArrowLeft, Ticket, Filter, X, MessageCircle, AtSign, EyeOff, Eye,
} from 'lucide-react';
import { RoleTag, AdminTag } from '@/components/RoleTag';
import { useDebouncedCallback } from 'use-debounce';
import PageChatPanel from '@/components/PageChatPanel';

type ListMember = GetMemberDirectoryOutputType['members'][0];
type FullMember = GetMemberProfileOutputType['member'];
type AvailableRole = GetMemberDirectoryOutputType['availableRoles'][0];

function initials(name: string) {
  return name.split(' ').map(n => n[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();
}

/* ── List item ── */
function MemberListItem({
  member, selected, onClick,
}: { member: ListMember; selected: boolean; onClick: () => void }) {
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
          {member.profileHidden ? <EyeOff size={16} /> : initials(member.nickname || member.fullName)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className={`font-medium text-sm truncate ${selected ? 'text-primary-foreground' : 'text-foreground'}`}>
          {member.nickname || member.fullName}
          {member.isSelf && (
            <span className={`ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full align-middle ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary'}`}>
              You
            </span>
          )}
          {member.profileHidden && (
            <span className={`ml-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full align-middle ${selected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              Hidden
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
function MemberProfile({ member, onBack, isAdmin, onReveal, isRevealed }: { member: FullMember; onBack?: () => void; isAdmin?: boolean; onReveal?: () => void; isRevealed?: boolean }) {
  const isHiddenView = member.profileHidden && !member.hometown && !member.profession;

  return (
    <div className="overflow-y-auto h-full">
      {onBack && (
        <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-sm border-b border-border px-4 py-3 md:hidden">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 -ml-1 text-sm">
            <ArrowLeft size={16} />
            Back to list
          </Button>
        </div>
      )}

      <div className="p-5 md:p-8 space-y-4 max-w-lg mx-auto">
        {/* Admin reveal toggle for hidden profiles */}
        {isAdmin && member.profileHidden && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-200 bg-amber-50">
            <div className="flex items-center gap-2 min-w-0">
              <EyeOff size={14} className="text-amber-600 shrink-0" />
              <p className="text-xs font-medium text-amber-800">This member has hidden their profile</p>
            </div>
            <button
              onClick={onReveal}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition-colors shrink-0 bg-amber-100 hover:bg-amber-200 text-amber-800"
            >
              {isRevealed ? <><EyeOff size={12} /> Hide</> : <><Eye size={12} /> Reveal</>}
            </button>
          </div>
        )}

        {isHiddenView && !isRevealed ? (
          /* Hidden profile placeholder */
          <div className="flex flex-col items-center text-center gap-4 py-12">
            <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center">
              <EyeOff size={36} className="text-muted-foreground/40" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">{member.nickname || member.fullName}</h2>
              <p className="text-sm text-muted-foreground mt-2">This member has chosen to keep their profile private.</p>
            </div>
          </div>
        ) : (
          /* Normal profile view */
          <>
            <div className="flex flex-col items-center text-center gap-3 pb-5 border-b border-border">
              <Avatar className="w-24 h-24 ring-4 ring-primary/20 shadow-md">
                <AvatarImage src={member.profilePhotoUrl} alt={member.nickname || member.fullName} className="object-cover" />
                <AvatarFallback className="text-3xl font-bold bg-primary/10 text-primary">
                  {initials(member.nickname || member.fullName)}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-xl font-bold text-foreground leading-tight">{member.nickname || member.fullName}</h2>
                {false && member.nickname && member.fullName !== member.nickname && (
                  <p className="text-xs text-muted-foreground mt-0.5">{member.fullName}</p>
                )}
                {member.profession && (
                  <p className="text-muted-foreground text-sm mt-1 flex items-center justify-center gap-1.5">
                    <Briefcase size={13} />
                    {member.profession}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <InfoRow icon={<MapPin size={15} />} label="Hometown" value={member.hometown} />
              <InfoRow icon={<Building2 size={15} />} label="Neighbourhood in Bengaluru" value={member.neighborhoodInBengaluru} />
            </div>

            {member.aboutMe && (
              <div className="px-4 py-3.5 rounded-xl border border-border bg-card">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">About</p>
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{member.aboutMe}</p>
              </div>
            )}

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

            {member.registeredAt && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground px-1 pb-2">
                <CalendarDays size={12} />
                Member since {new Date(member.registeredAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ── Role filter pills (admin only) ── */
const COLOR_HEX: Record<string, string> = {
  red:'#ef4444', orange:'#f97316', yellow:'#eab308', green:'#22c55e',
  teal:'#14b8a6', blue:'#3b82f6', purple:'#a855f7', pink:'#ec4899', gray:'#6b7280',
};

function RoleFilterPills({ roles, active, onChange }: {
  roles: AvailableRole[];
  active: string;
  onChange: (role: string) => void;
}) {
  if (roles.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-3 pb-2.5">
      <button
        onClick={() => onChange('')}
        className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
          active === '' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-foreground/40'
        }`}
      >
        All
      </button>
      {roles.map(r => {
        const hex = COLOR_HEX[r.color] ?? COLOR_HEX.gray;
        const isActive = active === r.name;
        return (
          <button
            key={r.name}
            onClick={() => onChange(isActive ? '' : r.name)}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-colors ${
              isActive ? 'bg-card border-border shadow-sm' : 'border-dashed border-border text-muted-foreground hover:border-foreground/40'
            }`}
            style={isActive ? { color: hex, borderColor: `${hex}55` } : {}}
          >
            <span className="rounded-full shrink-0" style={{ width: 6, height: 6, backgroundColor: hex, opacity: isActive ? 1 : 0.5 }} />
            {r.name}
            {isActive && <X size={10} className="ml-0.5" />}
          </button>
        );
      })}
    </div>
  );
}

/* ── Member list panel ── */
function MemberList({
  members, loading, loadingMore, total, search, selectedId,
  onSearch, onSelect, listRef, onScroll, isAdmin, availableRoles, roleFilter, onRoleFilter,
}: {
  members: ListMember[];
  loading: boolean;
  loadingMore: boolean;
  total: number;
  search: string;
  selectedId: string | null;
  onSearch: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSelect: (m: ListMember) => void;
  listRef: React.RefObject<HTMLDivElement>;
  onScroll: () => void;
  isAdmin: boolean;
  availableRoles: AvailableRole[];
  roleFilter: string;
  onRoleFilter: (role: string) => void;
}) {
  return (
    <div className="flex flex-col min-h-0 h-full">
      <div className="p-3 pb-2 border-b border-border shrink-0 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={onSearch}
            placeholder="Search members…"
            className="pl-9 h-9 text-sm"
          />
        </div>
        {isAdmin && availableRoles.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 px-0.5 mb-1.5">
              <Filter size={11} className="text-muted-foreground" />
              <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Filter by role</span>
            </div>
            <RoleFilterPills roles={availableRoles} active={roleFilter} onChange={onRoleFilter} />
          </div>
        )}
      </div>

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
  const [members, setMembers] = useState<ListMember[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [availableRoles, setAvailableRoles] = useState<AvailableRole[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profile, setProfile] = useState<FullMember | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'profile'>('list');
  const [activeTab, setActiveTab] = useState<'members' | 'chat'>(() =>
    window.location.hash === '#chat' ? 'chat' : 'members'
  );
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [chatMembers, setChatMembers] = useState<{ id: string; fullName: string }[]>([]);
  const [pendingMention, setPendingMention] = useState<{ id: string; fullName: string } | null>(null);
  const [mobileRosterOpen, setMobileRosterOpen] = useState(false);
  const offsetRef = useRef(0);
  const searchRef = useRef('');
  const roleFilterRef = useRef('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [authLoading, user, loginWithRedirect]);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'Admin' || user.role === 'Super Admin') { setMemberStatus('Approved'); setStatusLoading(false); return; }
    getMyProfile({})
      .then(p => setMemberStatus(p.status))
      .catch(() => setMemberStatus(undefined))
      .finally(() => setStatusLoading(false));
  }, [user]);

  const fetchPage = useCallback(async (q: string, rf: string, offset: number, replace: boolean) => {
    if (!user) return;
    if (replace) setLoading(true); else setLoadingMore(true);
    try {
      const res = await getMemberDirectory({ search: q, offset, roleFilter: rf || undefined });
      setMembers(prev => replace ? res.members : [...prev, ...res.members]);
      setHasMore(res.hasMore);
      setTotal(res.total);
      offsetRef.current = offset + res.members.length;
      if (replace) setAvailableRoles(res.availableRoles);
    } catch {
      if (replace) setMembers([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [user]);



  // Fetch chat members roster when chat tab is active
  useEffect(() => {
    if (activeTab !== 'chat' || !user) return;
    getPageChatMembers({ slug: 'member-directory' })
      .then(r => setChatMembers(r.members))
      .catch(() => {});
  }, [activeTab, user]);

  useEffect(() => {
    if (user) { offsetRef.current = 0; fetchPage('', '', 0, true); }
  }, [user, fetchPage]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    offsetRef.current = 0;
    setSelectedId(null);
    setProfile(null);
    setMobileView('list');
    fetchPage(q, roleFilterRef.current, 0, true);
  }, 350);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value;
    setSearch(q);
    searchRef.current = q;
    debouncedSearch(q);
  };

  const handleRoleFilter = (role: string) => {
    setRoleFilter(role);
    roleFilterRef.current = role;
    offsetRef.current = 0;
    setSelectedId(null);
    setProfile(null);
    setMobileView('list');
    fetchPage(searchRef.current, role, 0, true);
  };

  const handleSelectMember = async (member: ListMember) => {
    if (selectedId === member.id) { setMobileView('profile'); return; }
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

  const handleRevealToggle = useCallback(() => {
    if (!selectedId) return;
    setRevealedIds(prev => {
      const next = new Set(prev);
      if (next.has(selectedId)) {
        next.delete(selectedId);
      } else {
        next.add(selectedId);
        // Re-fetch profile to get full details
        setLoadingProfile(true);
        getMemberProfile({ memberId: selectedId }).then(res => setProfile(res.member)).catch(() => {}).finally(() => setLoadingProfile(false));
      }
      return next;
    });
  }, [selectedId]);

  const handleListScroll = () => {
    const el = listRef.current;
    if (!el || loadingMore || !hasMore) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 80) {
      fetchPage(searchRef.current, roleFilterRef.current, offsetRef.current, false);
    }
  };

  if (authLoading || !user || statusLoading) return null;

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

  const isAdmin = user?.role === 'Admin' || user?.role === 'Super Admin';

  const listProps = {
    members, loading, loadingMore, total, search, selectedId,
    onSearch: handleSearch,
    onSelect: handleSelectMember,
    listRef,
    onScroll: handleListScroll,
    isAdmin,
    availableRoles,
    roleFilter,
    onRoleFilter: handleRoleFilter,
  };

  const profilePanel = loadingProfile
    ? <ProfileSkeleton />
    : profile
      ? <MemberProfile
          member={profile}
          onBack={() => setMobileView('list')}
          isAdmin={isAdmin}
          onReveal={handleRevealToggle}
          isRevealed={!!(selectedId && revealedIds.has(selectedId))}
        />
      : <EmptyProfile />;

  return (
    <div className="flex flex-col" style={{ height: 'calc(100dvh - 64px)' }}>
      {activeTab !== 'chat' && (
        <div className="border-b border-border bg-card px-4 md:px-6 py-3 md:py-4 shrink-0">
          <div className="flex items-center justify-between gap-3 max-w-7xl mx-auto">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 md:w-6 md:h-6 text-primary shrink-0" />
              <div>
                <h1 className="text-lg md:text-xl font-bold text-foreground leading-tight">Member Directory</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">Connect with fellow community members</p>
              </div>
            </div>
            {/* Tab switcher */}
            <div className="flex items-center bg-muted rounded-lg p-1 gap-0.5 shrink-0">
              <button
                onClick={() => setActiveTab('members')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'members'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Users size={14} />
                <span className="hidden sm:inline">Members</span>
              </button>
              <button
                onClick={() => setActiveTab('chat')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors text-muted-foreground hover:text-foreground"
              >
                <MessageCircle size={14} />
                <span className="hidden sm:inline">Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'chat' ? (
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">

          {/* Chat header */}
          <div className="shrink-0 flex items-center justify-between border-b border-border bg-card/80 px-4 py-2 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <MessageCircle size={14} className="text-primary shrink-0" />
              <span className="text-sm font-semibold text-foreground truncate">Community Chat</span>
              {chatMembers.length > 0 && (
                <span className="hidden sm:inline text-xs text-muted-foreground shrink-0">
                  · {chatMembers.length} members
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile: toggle roster */}
              <button
                onClick={() => setMobileRosterOpen(v => !v)}
                className={`md:hidden flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                  mobileRosterOpen
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                <Users size={12} />
                <span>{chatMembers.length}</span>
              </button>
              <button
                onClick={() => setActiveTab('members')}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80 px-3 py-1.5 rounded-md font-medium transition-colors"
              >
                <Users size={12} />
                <span className="hidden sm:inline">Directory</span>
              </button>
            </div>
          </div>

          {/* Mobile: horizontal scrollable roster strip */}
          {mobileRosterOpen && (
            <div className="md:hidden shrink-0 border-b border-border bg-card/60 px-3 py-2.5">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                  <AtSign size={10} /> Click a member to mention
                </p>
                <button onClick={() => setMobileRosterOpen(false)}>
                  <X size={13} className="text-muted-foreground" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <div className="flex gap-3 pb-1">
                  {chatMembers.map(m => (
                    <button
                      key={m.id}
                      onClick={() => { setPendingMention(m); setMobileRosterOpen(false); }}
                      className="flex flex-col items-center gap-1 shrink-0 group"
                    >
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-[11px] font-bold text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        {initials(m.fullName)}
                      </div>
                      <span className="text-[10px] text-muted-foreground max-w-[52px] truncate leading-tight">
                        {m.fullName.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Body: sidebar + chat */}
          <div className="flex-1 min-h-0 flex overflow-hidden">

            {/* Desktop roster sidebar */}
            <div className="hidden md:flex w-52 lg:w-60 shrink-0 border-r border-border flex-col bg-card/30 min-h-0">
              <div className="px-3 py-2.5 border-b border-border shrink-0">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                  <Users size={10} /> Members · {chatMembers.length}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                  <AtSign size={9} /> Click to mention
                </p>
              </div>
              <div className="flex-1 overflow-y-auto py-1">
                {chatMembers.length === 0 ? (
                  <div className="flex items-center justify-center py-10 text-xs text-muted-foreground">
                    <span className="animate-pulse">Loading…</span>
                  </div>
                ) : (
                  chatMembers.map(m => (
                    <button
                      key={m.id}
                      onClick={() => setPendingMention(m)}
                      title={`Mention @${m.fullName}`}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 mx-1 rounded-lg hover:bg-primary/8 active:bg-primary/15 transition-colors text-left group"
                      style={{ width: 'calc(100% - 8px)' }}
                    >
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-[9px] font-bold text-primary shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        {initials(m.fullName)}
                      </div>
                      <span className="text-xs text-foreground truncate flex-1 leading-tight">
                        {m.fullName}
                      </span>
                      <AtSign size={9} className="text-muted-foreground/30 group-hover:text-primary/60 shrink-0 transition-colors" />
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Chat panel */}
            <div className="flex-1 min-h-0 overflow-hidden">
              <PageChatPanel
                slug="member-directory"
                loginWithRedirect={loginWithRedirect}
                triggerMention={pendingMention}
                onMentionConsumed={() => setPendingMention(null)}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col flex-1 min-h-0 md:hidden">
            {mobileView === 'list' ? (
              <MemberList {...listProps} />
            ) : (
              <div className="flex-1 min-h-0 overflow-hidden">
                {profilePanel}
              </div>
            )}
          </div>

          <div className="hidden md:flex flex-1 min-h-0 max-w-7xl mx-auto w-full">
            <div className="w-72 lg:w-80 shrink-0 border-r border-border flex flex-col min-h-0">
              <MemberList {...listProps} />
            </div>
            <div className="flex-1 min-w-0 bg-background overflow-hidden">
              {profilePanel}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
