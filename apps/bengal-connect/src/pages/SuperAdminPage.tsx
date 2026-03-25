import { useEffect, useState, useMemo } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { superAdminGetDashboard, superAdminChangeRole } from 'zite-endpoints-sdk';
import type { SuperAdminGetDashboardOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  ShieldCheck, Users, UserCog, Activity, Search,
  Crown, Shield, User, Clock, ArrowUpDown, Phone,
} from 'lucide-react';
import { format } from 'date-fns';

type DashboardData = SuperAdminGetDashboardOutputType;
type UserRecord = DashboardData['users'][0];
type ActivityRecord = DashboardData['activities'][0];

const ROLE_BADGE: Record<string, { icon: React.ReactNode; className: string }> = {
  'Super Admin': { icon: <Crown size={11} />, className: 'bg-purple-100 text-purple-800 border-purple-200' },
  Admin: { icon: <Shield size={11} />, className: 'bg-blue-100 text-blue-800 border-blue-200' },
  Member: { icon: <User size={11} />, className: 'bg-green-100 text-green-800 border-green-200' },
};

function RoleBadge({ role }: { role: string }) {
  const config = ROLE_BADGE[role] ?? ROLE_BADGE.Member;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${config.className}`}>
      {config.icon} {role}
    </span>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground leading-none">{value}</p>
          <p className="text-xs text-muted-foreground mt-1 font-medium">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Activity Grid ─── */
function ActivityGrid({ activities, title, emptyText }: {
  activities: ActivityRecord[];
  title: string;
  emptyText: string;
}) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    if (!search) return activities;
    const q = search.toLowerCase();
    return activities.filter(a =>
      a.actorName.toLowerCase().includes(q) ||
      a.action.toLowerCase().includes(q) ||
      a.details.toLowerCase().includes(q) ||
      a.targetName.toLowerCase().includes(q)
    );
  }, [activities, search]);

  if (activities.length === 0) {
    return (
      <Card>
        <CardContent className="py-16 text-center text-muted-foreground">
          <Activity size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm font-medium">{emptyText}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Activity size={16} className="text-primary" />
            {title} ({activities.length})
          </CardTitle>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search activities…"
              className="pl-8 h-8 text-xs w-56"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {/* Table header */}
        <div className="hidden sm:grid grid-cols-[1.2fr_0.8fr_1.5fr_1fr_0.7fr] gap-2 px-4 py-2.5 bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          <span>Actor</span>
          <span>Action</span>
          <span>Details</span>
          <span>Target</span>
          <span>When</span>
        </div>
        <div className="max-h-[600px] overflow-y-auto divide-y divide-border">
          {filtered.map(a => (
            <div key={a.id} className="grid sm:grid-cols-[1.2fr_0.8fr_1.5fr_1fr_0.7fr] gap-2 px-4 py-3 hover:bg-muted/30 transition-colors items-start text-sm">
              {/* Actor */}
              <div className="min-w-0">
                <p className="font-medium text-foreground truncate">{a.actorName}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <RoleBadge role={a.actorRole} />
                </div>
                {a.actorPhone && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Phone size={10} /> {a.actorPhone}
                  </p>
                )}
              </div>
              {/* Action */}
              <div>
                <Badge variant="outline" className="text-xs font-medium">{a.action}</Badge>
              </div>
              {/* Details */}
              <p className="text-muted-foreground text-xs leading-relaxed">{a.details}</p>
              {/* Target */}
              <div className="min-w-0">
                {a.targetType && (
                  <p className="text-xs text-muted-foreground truncate">
                    <span className="font-medium text-foreground">{a.targetType}:</span> {a.targetName}
                  </p>
                )}
              </div>
              {/* When */}
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock size={10} />
                {a.performedAt ? format(new Date(a.performedAt), 'MMM d, h:mm a') : '—'}
              </p>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-muted-foreground text-sm">No matching activities found.</div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Change Role Panel ─── */
function ChangeRolePanel({ users, currentUserId, onChangeRole, loading }: {
  users: UserRecord[];
  currentUserId: string;
  onChangeRole: (user: UserRecord, newRole: string) => void;
  loading: boolean;
}) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const filtered = useMemo(() =>
    users
      .filter(u => {
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (search) {
          const q = search.toLowerCase();
          return u.email.toLowerCase().includes(q) ||
            (u.firstName ?? '').toLowerCase().includes(q) ||
            (u.lastName ?? '').toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        const order: Record<string, number> = { 'Super Admin': 0, Admin: 1, Member: 2 };
        return (order[a.role ?? 'Member'] ?? 9) - (order[b.role ?? 'Member'] ?? 9);
      }),
    [users, search, roleFilter]
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowUpDown size={16} className="text-primary" />
            Change Member Roles
          </CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users…" className="pl-8 h-8 text-xs w-44" />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="Super Admin">Super Admin</SelectItem>
                <SelectItem value="Admin">Admin</SelectItem>
                <SelectItem value="Member">Member</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {loading ? (
          <div className="space-y-2 p-4">{[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <Users size={28} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">No users found</p>
          </div>
        ) : (
          <div className="max-h-[600px] overflow-y-auto divide-y divide-border">
            {filtered.map(u => {
              const name = [u.firstName, u.lastName].filter(Boolean).join(' ') || '—';
              const isSelf = u.id === currentUserId;
              const canChange = !isSelf && u.role !== 'Super Admin';
              return (
                <div key={u.id} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                    {name !== '—' ? name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-foreground truncate">{name}</span>
                      {isSelf && <Badge variant="outline" className="text-[10px] py-0">You</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    {u.phone && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Phone size={10} />{u.phone}</p>}
                  </div>
                  <div className="shrink-0">
                    {canChange ? (
                      <Select value={u.role ?? 'Member'} onValueChange={v => onChangeRole(u, v)}>
                        <SelectTrigger className="h-8 w-[110px] text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Member">Member</SelectItem>
                          <SelectItem value="Admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <RoleBadge role={u.role ?? 'Member'} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── Tab config ─── */
const TAB_OPTIONS = [
  { value: 'roles', label: '🔄 Change Role' },
  { value: 'admin-activity', label: '🛡️ Admin Activities' },
  { value: 'volunteer-activity', label: '🤝 Volunteer Activities' },
];

/* ─── Main Page ─── */
export default function SuperAdminPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('roles');
  const [confirmDialog, setConfirmDialog] = useState<{ user: UserRecord; newRole: string } | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const loadData = () => {
    setLoading(true);
    superAdminGetDashboard({ activityLimit: 500 })
      .then(setData)
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (user?.role === 'Super Admin') loadData();
  }, [user]);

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

  const handleChangeRole = async () => {
    if (!confirmDialog) return;
    setChanging(true);
    try {
      await superAdminChangeRole({ userId: confirmDialog.user.id, newRole: confirmDialog.newRole as 'Member' | 'Admin' });
      toast.success(`Role changed to ${confirmDialog.newRole}`);
      setConfirmDialog(null);
      loadData();
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to change role');
    } finally {
      setChanging(false);
    }
  };

  // Filter activities by actor role
  const adminActivities = useMemo(() =>
    (data?.activities ?? []).filter(a => a.actorRole === 'Admin' || a.actorRole === 'Super Admin'),
    [data?.activities]
  );

  const volunteerActivities = useMemo(() =>
    (data?.activities ?? []).filter(a => {
      // Volunteers are members with actorRole containing "Volunteer" or who are Members performing review-like actions
      const role = a.actorRole.toLowerCase();
      return role.includes('volunteer') || role === 'member';
    }),
    [data?.activities]
  );

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
          <Crown size={20} className="text-purple-700" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Super Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Manage roles and monitor admin &amp; volunteer activities</p>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 mb-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-[84px] rounded-xl" />)}
        </div>
      ) : data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 mb-6">
          <StatCard icon={<Users size={20} className="text-blue-600" />} label="Total Users" value={data.stats.totalUsers} color="bg-blue-50" />
          <StatCard icon={<Shield size={20} className="text-indigo-600" />} label="Admins" value={data.stats.admins} color="bg-indigo-50" />
          <StatCard icon={<UserCog size={20} className="text-green-600" />} label="Approved Members" value={data.stats.totalApprovedMembers} color="bg-green-50" />
          <StatCard icon={<Clock size={20} className="text-amber-600" />} label="Pending" value={data.stats.pendingMembers} color="bg-amber-50" />
        </div>
      )}

      {/* Tabs with dropdown on mobile */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Mobile: dropdown */}
        <div className="md:hidden mb-4">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select section" />
            </SelectTrigger>
            <SelectContent>
              {TAB_OPTIONS.map(tab => (
                <SelectItem key={tab.value} value={tab.value}>{tab.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Desktop: tab strip */}
        <TabsList className="hidden md:flex flex-wrap h-auto gap-1 mb-6 p-1">
          {TAB_OPTIONS.map(tab => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-xs">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* 1. Change Role */}
        <TabsContent value="roles">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Change Member Roles</h2>
            <p className="text-sm text-muted-foreground">Promote a Member to Admin or demote an Admin to Member.</p>
          </div>
          <ChangeRolePanel
            users={data?.users ?? []}
            currentUserId={user.id}
            onChangeRole={(u, newRole) => setConfirmDialog({ user: u, newRole })}
            loading={loading}
          />
        </TabsContent>

        {/* 2. Monitor Admin Activities */}
        <TabsContent value="admin-activity">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Admin Activity Monitor</h2>
            <p className="text-sm text-muted-foreground">Track actions by Admins — member deletions, story reviews, role changes, and more.</p>
          </div>
          {loading ? (
            <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
          ) : (
            <ActivityGrid
              activities={adminActivities}
              title="Admin Activities"
              emptyText="No admin activities recorded yet. Actions by admins will appear here."
            />
          )}
        </TabsContent>

        {/* 3. Monitor Volunteer Activities */}
        <TabsContent value="volunteer-activity">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Volunteer Activity Monitor</h2>
            <p className="text-sm text-muted-foreground">Track actions by Volunteers — form submission reviews, notes, and more.</p>
          </div>
          {loading ? (
            <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
          ) : (
            <ActivityGrid
              activities={volunteerActivities}
              title="Volunteer Activities"
              emptyText="No volunteer activities recorded yet. Actions by volunteers will appear here."
            />
          )}
        </TabsContent>
      </Tabs>

      {/* Role Change Confirmation */}
      <AlertDialog open={!!confirmDialog} onOpenChange={open => !changing && !open && setConfirmDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change User Role?</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to change the role of <strong>{confirmDialog?.user.email}</strong> from{' '}
              <strong>{confirmDialog?.user.role ?? 'Member'}</strong> to <strong>{confirmDialog?.newRole}</strong>.
              {confirmDialog?.newRole === 'Admin' && (
                <span className="block mt-2 text-amber-600 font-medium">
                  This will grant them full Admin Panel access.
                </span>
              )}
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
