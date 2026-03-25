import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { superAdminGetDashboard, superAdminChangeRole } from 'zite-endpoints-sdk';
import type { SuperAdminGetDashboardOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  ShieldCheck, Users, UserCog, Activity, Search,
  Crown, Shield, User, Clock, ArrowUpDown, ChevronDown,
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

function ActivityItem({ activity }: { activity: ActivityRecord }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3 border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
        <Activity size={14} className="text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-sm text-foreground">{activity.action}</span>
          {activity.actorRole && <RoleBadge role={activity.actorRole} />}
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">{activity.details}</p>
        <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
          <span className="font-medium">{activity.actorName}</span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Clock size={10} />
            {activity.performedAt ? format(new Date(activity.performedAt), 'MMM d, yyyy h:mm a') : '—'}
          </span>
          {activity.targetType && (
            <>
              <span>•</span>
              <span>{activity.targetType}: {activity.targetName}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function UserRow({ user, onChangeRole, isSelf }: {
  user: UserRecord; onChangeRole: (user: UserRecord, newRole: string) => void; isSelf: boolean;
}) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || '—';
  const canChange = !isSelf && user.role !== 'Super Admin';

  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
        {name !== '—' ? name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-foreground truncate">{name}</span>
          {isSelf && <Badge variant="outline" className="text-[10px] py-0">You</Badge>}
        </div>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>
      <div className="shrink-0 flex items-center gap-2">
        {canChange ? (
          <Select value={user.role ?? 'Member'} onValueChange={v => onChangeRole(user, v)}>
            <SelectTrigger className="h-8 w-[110px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Member">Member</SelectItem>
              <SelectItem value="Admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <RoleBadge role={user.role ?? 'Member'} />
        )}
      </div>
    </div>
  );
}

export default function SuperAdminPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [activeTab, setActiveTab] = useState<'users' | 'activity'>('activity');
  const [confirmDialog, setConfirmDialog] = useState<{ user: UserRecord; newRole: string } | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const loadData = () => {
    setLoading(true);
    superAdminGetDashboard({ activityLimit: 100 })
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

  const filteredUsers = (data?.users ?? [])
    .filter(u => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (userSearch) {
        const q = userSearch.toLowerCase();
        return (
          u.email.toLowerCase().includes(q) ||
          (u.firstName ?? '').toLowerCase().includes(q) ||
          (u.lastName ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      const order: Record<string, number> = { 'Super Admin': 0, Admin: 1, Member: 2 };
      return (order[a.role ?? 'Member'] ?? 9) - (order[b.role ?? 'Member'] ?? 9);
    });

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
          <Crown size={20} className="text-purple-700" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Super Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Monitor all admin activities and manage user roles</p>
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

      {/* Tab switcher */}
      <div className="flex items-center gap-1 bg-muted rounded-lg p-1 mb-5 w-fit">
        <button
          onClick={() => setActiveTab('activity')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'activity' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Activity size={14} /> Activity Log
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'users' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <ArrowUpDown size={14} /> User Roles
        </button>
      </div>

      {/* Activity Log Tab */}
      {activeTab === 'activity' && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity size={16} className="text-primary" />
              Admin Activity Log
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="space-y-3 p-4">
                {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-16 rounded-lg" />)}
              </div>
            ) : (data?.activities ?? []).length === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <Activity size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No activity recorded yet</p>
                <p className="text-xs mt-1">Admin actions will appear here as they happen</p>
              </div>
            ) : (
              <div className="max-h-[600px] overflow-y-auto">
                {data!.activities.map(a => <ActivityItem key={a.id} activity={a} />)}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* User Roles Tab */}
      {activeTab === 'users' && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle className="text-base flex items-center gap-2">
                <UserCog size={16} className="text-primary" />
                User Role Management
              </CardTitle>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                    placeholder="Search users…"
                    className="pl-8 h-8 text-xs w-44"
                  />
                </div>
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger className="h-8 w-[120px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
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
              <div className="space-y-2 p-4">
                {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Users size={28} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">No users found</p>
              </div>
            ) : (
              <div className="max-h-[600px] overflow-y-auto">
                {filteredUsers.map(u => (
                  <UserRow
                    key={u.id}
                    user={u}
                    isSelf={u.id === user.id}
                    onChangeRole={(u, newRole) => setConfirmDialog({ user: u, newRole })}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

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
