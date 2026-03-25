import { useState, useEffect, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import {
  superAdminGetUsers, superAdminGetActivities, superAdminGetStats,
  superAdminChangeRole,
} from 'zite-endpoints-sdk';
import type {
  SuperAdminGetUsersOutputType, SuperAdminGetActivitiesOutputType,
  SuperAdminGetStatsOutputType,
} from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  ShieldCheck, Users, UserCog, Activity, Search,
  Crown, Shield, User, Clock, Phone, RefreshCw,
  ChevronLeft, ChevronRight, Download, FileText,
} from 'lucide-react';
import NdaManagementPanel from '@/components/admin/NdaManagementPanel';
import ErrorConsolePanel from '@/components/admin/ErrorConsolePanel';
import CommunityRulesPanel from '@/components/admin/CommunityRulesPanel';
import CouponAssignPanel from '@/components/admin/CouponAssignPanel';
import EligibleMembersPanel from '@/components/admin/EligibleMembersPanel';
import { format } from 'date-fns';
import { useDebouncedCallback } from 'use-debounce';

/* ─── Types ─── */
type UserRecord = SuperAdminGetUsersOutputType['users'][0];
type ActivityRecord = SuperAdminGetActivitiesOutputType['activities'][0];
type Stats = SuperAdminGetStatsOutputType;

/* ─── Shared Components ─── */
function RoleBadge({ role }: { role: string }) {
  const r = String(role || 'Member');
  let icon: React.ReactNode;
  let cls: string;
  if (r === 'Super Admin') { icon = <Crown size={11} />; cls = 'bg-primary/10 text-primary border-primary/20'; }
  else if (r === 'Admin') { icon = <Shield size={11} />; cls = 'bg-accent text-accent-foreground border-accent'; }
  else { icon = <User size={11} />; cls = 'bg-muted text-muted-foreground border-border'; }
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>{icon} {r}</span>;
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
        <div>
          <p className="text-2xl font-bold text-foreground leading-none">{value}</p>
          <p className="text-xs text-muted-foreground mt-1 font-medium">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

const PAGE_SIZE_OPTIONS = ['10', '25', '50'];

function PaginationBar({ page, totalPages, total, pageSize, onPageChange, onPageSizeChange }: {
  page: number; totalPages: number; total: number; pageSize: number;
  onPageChange: (p: number) => void; onPageSizeChange: (s: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground pt-3">
      <span>{total === 0 ? 'No results' : `Showing ${start}–${end} of ${total}`}</span>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline">Rows:</span>
          <Select value={String(pageSize)} onValueChange={v => onPageSizeChange(Number(v))}>
            <SelectTrigger className="h-7 w-16 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onPageChange(1)} disabled={page <= 1}>
            <ChevronLeft size={11} className="mr-[-4px]" /><ChevronLeft size={11} />
          </Button>
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
            <ChevronLeft size={13} />
          </Button>
          <span className="px-2 min-w-[80px] text-center">{page} / {totalPages}</span>
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>
            <ChevronRight size={13} />
          </Button>
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onPageChange(totalPages)} disabled={page >= totalPages}>
            <ChevronRight size={11} className="mr-[-4px]" /><ChevronRight size={11} />
          </Button>
        </div>
      </div>
    </div>
  );
}

function LoadPrompt({ label, description, onLoad, loading }: {
  label: string; description: string; onLoad: () => void; loading: boolean;
}) {
  return (
    <Card>
      <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Download size={24} className="text-primary" />
        </div>
        <div>
          <p className="font-semibold text-foreground">{label}</p>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>
        <Button onClick={onLoad} disabled={loading} className="gap-2">
          {loading ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          {loading ? 'Loading…' : 'Load Data'}
        </Button>
      </CardContent>
    </Card>
  );
}

/* ─── Users (Roles) Tab ─── */
function UsersTab({ userId, onRoleChange }: { userId: string; onRoleChange: () => void }) {
  const [data, setData] = useState<SuperAdminGetUsersOutputType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<{ user: UserRecord; newRole: string } | null>(null);
  const [changing, setChanging] = useState(false);

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const res = await superAdminGetUsers({ page: p, pageSize: ps, search: q || undefined });
      setData(res);
      setLoaded(true);
    } catch { toast.error('Failed to load users'); }
    finally { setLoading(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q);
    setPage(1);
    fetchData(1, pageSize, q);
  }, 400);

  const handleSearchInput = (val: string) => {
    setSearchInput(val);
    debouncedSearch(val);
  };

  const handlePageChange = (p: number) => { setPage(p); fetchData(p, pageSize, search); };
  const handlePageSizeChange = (ps: number) => { setPageSize(ps); setPage(1); fetchData(1, ps, search); };
  const refresh = () => fetchData(page, pageSize, search);

  const handleChangeRole = async () => {
    if (!confirmDialog) return;
    setChanging(true);
    try {
      await superAdminChangeRole({ userId: confirmDialog.user.id, newRole: confirmDialog.newRole as 'Member' | 'Admin' });
      toast.success(`Role changed to ${confirmDialog.newRole}`);
      setConfirmDialog(null);
      onRoleChange();
      refresh();
    } catch (e: any) { toast.error(e?.message ?? 'Failed to change role'); }
    finally { setChanging(false); }
  };

  if (!loaded) {
    return (
      <LoadPrompt label="Load User Roles" description="Click below to fetch all users and their current roles." onLoad={() => fetchData(1, pageSize, '')} loading={loading} />
    );
  }

  const users = data?.users ?? [];

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, email, phone…" value={searchInput} onChange={e => handleSearchInput(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 gap-1.5 text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Name</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Email</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden sm:table-cell">Phone</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Role</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden md:table-cell">Joined</th>
                <th className="px-4 py-3 text-right font-semibold text-foreground text-xs uppercase tracking-wide w-28">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && users.length === 0 ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td colSpan={6} className="px-4 py-3"><Skeleton className="h-5 w-full rounded" /></td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-muted-foreground">No users found.</td></tr>
              ) : users.map((u, i) => {
                const name = [u.firstName, u.lastName].filter(Boolean).join(' ') || '—';
                const isSelf = u.id === userId;
                const role = u.role ?? 'Member';
                const canChange = !isSelf && role !== 'Super Admin';
                return (
                  <tr key={u.id} className={`border-t border-border transition-colors hover:bg-muted/30 ${i % 2 !== 0 ? 'bg-muted/20' : 'bg-card'}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                          {name !== '—' ? name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
                        </div>
                        <span className="font-medium truncate max-w-[140px]">{name}</span>
                        {isSelf && <Badge variant="outline" className="text-[10px] py-0">You</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground truncate max-w-[180px]">{u.email}</td>
                    <td className="px-4 py-3 text-muted-foreground hidden sm:table-cell">
                      {u.phone ? <span className="flex items-center gap-1"><Phone size={10} />{u.phone}</span> : '—'}
                    </td>
                    <td className="px-4 py-3"><RoleBadge role={role} /></td>
                    <td className="px-4 py-3 text-muted-foreground hidden md:table-cell">
                      {u.joinedAt ? (() => { try { return format(new Date(u.joinedAt), 'MMM d, yyyy'); } catch { return '—'; } })() : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canChange ? (
                        <Select value={role} onValueChange={v => setConfirmDialog({ user: u, newRole: v })}>
                          <SelectTrigger className="h-7 w-[100px] text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Member">Member</SelectItem>
                            <SelectItem value="Admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {data && (
        <PaginationBar page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onPageChange={handlePageChange} onPageSizeChange={handlePageSizeChange} />
      )}

      {/* Role change confirmation */}
      <AlertDialog open={!!confirmDialog} onOpenChange={open => { if (!changing && !open) setConfirmDialog(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change User Role?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>Change <strong>{confirmDialog?.user?.email}</strong> from <strong>{confirmDialog?.user?.role ?? 'Member'}</strong> to <strong>{confirmDialog?.newRole}</strong>.</p>
                {confirmDialog?.newRole === 'Admin' && <p className="mt-2 text-destructive font-medium">This grants full Admin Panel access.</p>}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={changing}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleChangeRole} disabled={changing}>
              {changing ? 'Changing…' : 'Confirm Change'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ─── Activities Tab ─── */
function ActivitiesTab({ roleFilter, title, description, emptyText }: {
  roleFilter: 'admin' | 'volunteer'; title: string; description: string; emptyText: string;
}) {
  const [data, setData] = useState<SuperAdminGetActivitiesOutputType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const res = await superAdminGetActivities({ page: p, pageSize: ps, search: q || undefined, roleFilter });
      setData(res);
      setLoaded(true);
    } catch { toast.error('Failed to load activities'); }
    finally { setLoading(false); }
  }, [roleFilter]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q);
    setPage(1);
    fetchData(1, pageSize, q);
  }, 400);

  const handleSearchInput = (val: string) => {
    setSearchInput(val);
    debouncedSearch(val);
  };

  const handlePageChange = (p: number) => { setPage(p); fetchData(p, pageSize, search); };
  const handlePageSizeChange = (ps: number) => { setPageSize(ps); setPage(1); fetchData(1, ps, search); };
  const refresh = () => fetchData(page, pageSize, search);

  if (!loaded) {
    return (
      <LoadPrompt label={`Load ${title}`} description={`Click below to fetch ${title.toLowerCase()}.`} onLoad={() => fetchData(1, pageSize, '')} loading={loading} />
    );
  }

  const activities = data?.activities ?? [];

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search actor, action, details…" value={searchInput} onChange={e => handleSearchInput(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 gap-1.5 text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Actor</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Action</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Details</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Target</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">When</th>
              </tr>
            </thead>
            <tbody>
              {loading && activities.length === 0 ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    <td colSpan={5} className="px-4 py-3"><Skeleton className="h-5 w-full rounded" /></td>
                  </tr>
                ))
              ) : activities.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-muted-foreground bg-card">
                    <Activity size={28} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">{emptyText}</p>
                  </td>
                </tr>
              ) : activities.map((a, i) => {
                const performedAtStr = a.performedAt
                  ? (() => { try { return format(new Date(a.performedAt), 'MMM d, h:mm a'); } catch { return '—'; } })()
                  : '—';
                return (
                  <tr key={a.id} className={`border-t border-border transition-colors hover:bg-muted/30 ${i % 2 !== 0 ? 'bg-muted/20' : 'bg-card'}`}>
                    <td className="px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{a.actorName}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <RoleBadge role={a.actorRole} />
                        </div>
                        {a.actorPhone && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Phone size={10} /> {a.actorPhone}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="text-xs font-medium">{a.action}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm text-foreground leading-relaxed break-words">
                        {a.details || <span className="text-muted-foreground">—</span>}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {a.targetType ? (
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-foreground">{a.targetType}</p>
                          <p className="text-sm text-foreground break-words">{a.targetName || '—'}</p>
                        </div>
                      ) : <span className="text-muted-foreground text-sm">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-foreground flex items-center gap-1 whitespace-nowrap">
                        <Clock size={10} className="text-muted-foreground" /> {performedAtStr}
                      </p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {data && (
        <PaginationBar page={data.page} totalPages={data.totalPages} total={data.total} pageSize={data.pageSize} onPageChange={handlePageChange} onPageSizeChange={handlePageSizeChange} />
      )}
    </div>
  );
}

/* ─── Tab Config ─── */
const TAB_OPTIONS = [
  { value: 'roles', label: '🔄 Change Roles' },
  { value: 'nda', label: '📝 NDA Management' },
  { value: 'admin-activity', label: '🛡️ Admin Activities' },
  { value: 'volunteer-activity', label: '🤝 Volunteer Activities' },
  { value: 'community-rules', label: '📋 Community Rules' },
  { value: 'error-console', label: '🐛 Error Console' },
  { value: 'coupons', label: '🎟 Coupon Console' },
  { value: 'eligible-members', label: '👥 Member Lists' },
];

/* ─── Main Page ─── */
export default function SuperAdminPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('roles');

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const loadStats = useCallback(() => {
    setStatsLoading(true);
    superAdminGetStats({})
      .then(setStats)
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, []);

  if (isLoading || !user) return null;
  if (user.role !== 'Super Admin') {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
          <ShieldCheck size={28} className="text-destructive" />
        </div>
        <h1 className="text-xl font-bold text-foreground">Access Denied</h1>
        <p className="text-muted-foreground mt-2">This page is exclusively for Super Admins.</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Crown size={20} className="text-primary" />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Super Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Manage roles and monitor admin &amp; volunteer activities</p>
        </div>
      </div>

      {/* Stats — load on demand */}
      {!stats && !statsLoading ? (
        <div className="mt-6 mb-6">
          <Button variant="outline" size="sm" onClick={loadStats} className="gap-1.5">
            <RefreshCw size={13} /> Load Stats
          </Button>
        </div>
      ) : statsLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 mb-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-[84px] rounded-xl" />)}
        </div>
      ) : stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 mb-6">
          <StatCard icon={<Users size={20} className="text-primary" />} label="Total Users" value={stats.totalUsers} color="bg-primary/10" />
          <StatCard icon={<Shield size={20} className="text-primary" />} label="Admins" value={stats.admins} color="bg-primary/10" />
          <StatCard icon={<UserCog size={20} className="text-primary" />} label="Approved Members" value={stats.totalApprovedMembers} color="bg-primary/10" />
          <StatCard icon={<Clock size={20} className="text-primary" />} label="Pending" value={stats.pendingMembers} color="bg-accent" />
        </div>
      )}

      {/* Tabs — Admin Panel grid style */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Mobile: dropdown for small screens */}
        <div className="sm:hidden mb-4">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue>{TAB_OPTIONS.find(t => t.value === activeTab)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {TAB_OPTIONS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Tab strip for sm+ screens */}
        <div className="hidden sm:block mb-6 overflow-x-auto pb-1">
          <TabsList className="inline-flex h-auto gap-1 p-1 min-w-max">
            {TAB_OPTIONS.map(t => (
              <TabsTrigger key={t.value} value={t.value} className="text-xs whitespace-nowrap px-3 py-1.5">{t.label}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        {/* Change Roles */}
        <TabsContent value="roles">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Change Member Roles</h2>
            <p className="text-sm text-muted-foreground">Promote a Member to Admin or demote an Admin to Member.</p>
          </div>
          <UsersTab userId={user.id} onRoleChange={() => { if (stats) loadStats(); }} />
        </TabsContent>

        {/* NDA Management */}
        <TabsContent value="nda">
          <NdaManagementPanel />
        </TabsContent>

        {/* Admin Activities */}
        <TabsContent value="admin-activity">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Admin Activity Monitor</h2>
            <p className="text-sm text-muted-foreground">Track actions by Admins — member deletions, story reviews, role changes, and more.</p>
          </div>
          <ActivitiesTab roleFilter="admin" title="Admin Activities" description="Fetch admin activity logs." emptyText="No admin activities recorded yet." />
        </TabsContent>

        {/* Volunteer Activities */}
        <TabsContent value="volunteer-activity">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Volunteer Activity Monitor</h2>
            <p className="text-sm text-muted-foreground">Track actions by Volunteers — form submission reviews, notes, phone views, and more.</p>
          </div>
          <ActivitiesTab roleFilter="volunteer" title="Volunteer Activities" description="Fetch volunteer activity logs." emptyText="No volunteer activities recorded yet." />
        </TabsContent>

        {/* Community Rules */}
        <TabsContent value="community-rules">
          <CommunityRulesPanel />
        </TabsContent>

        {/* Error Console */}
        <TabsContent value="error-console">
          <div className="mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">🐛 Live Error Console</h2>
            <p className="text-sm text-muted-foreground">Monitor API errors, frontend exceptions, and unhandled crashes in real-time.</p>
          </div>
          <ErrorConsolePanel />
        </TabsContent>

        {/* Coupon Console */}
        <TabsContent value="coupons">
          <div className="mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">🎟 Coupon Assignment Console</h2>
            <p className="text-sm text-muted-foreground">View all discount coupons and assign active ones to approved members.</p>
          </div>
          <CouponAssignPanel />
        </TabsContent>

        {/* Member Lists */}
        <TabsContent value="eligible-members">
          <div className="mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">👥 Member Lists</h2>
            <p className="text-sm text-muted-foreground">View all BBB members who have been assigned custom roles (e.g. Cricket Champions, Event Performers) via Admin Panel → Role Management. These members are eligible for coupon assignment.</p>
          </div>
          <EligibleMembersPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
