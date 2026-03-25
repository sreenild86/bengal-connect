import { useState, useMemo } from 'react';
import { useEffect } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { superAdminGetDashboard, superAdminChangeRole } from 'zite-endpoints-sdk';
import type { SuperAdminGetDashboardOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  Crown, Shield, User, Clock, ArrowUpDown, Phone,
  RefreshCw, Download,
} from 'lucide-react';
import { format } from 'date-fns';

type DashboardData = SuperAdminGetDashboardOutputType;
type UserRecord = DashboardData['users'][0];
type ActivityRecord = DashboardData['activities'][0];

function RoleBadge({ role }: { role: string }) {
  const r = String(role || 'Member');
  let icon: React.ReactNode;
  let cls: string;
  if (r === 'Super Admin') {
    icon = <Crown size={11} />;
    cls = 'bg-primary/10 text-primary border-primary/20';
  } else if (r === 'Admin') {
    icon = <Shield size={11} />;
    cls = 'bg-accent text-accent-foreground border-accent';
  } else {
    icon = <User size={11} />;
    cls = 'bg-muted text-muted-foreground border-border';
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
      {icon} {r}
    </span>
  );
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

/* ─── Load Data Prompt ─── */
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

/* ─── Section Refresh Header ─── */
function SectionHeader({ title, description, onRefresh, loading, children }: {
  title: string; description: string; onRefresh: () => void; loading: boolean; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {children}
        <Button size="sm" variant="outline" onClick={onRefresh} disabled={loading} className="gap-1.5">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </Button>
      </div>
    </div>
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
      String(a.actorName ?? '').toLowerCase().includes(q) ||
      String(a.action ?? '').toLowerCase().includes(q) ||
      String(a.details ?? '').toLowerCase().includes(q) ||
      String(a.targetName ?? '').toLowerCase().includes(q)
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
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search activities…" className="pl-8 h-8 text-xs w-56" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="hidden sm:grid grid-cols-[1.2fr_0.8fr_1.5fr_1fr_0.7fr] gap-2 px-4 py-2.5 bg-muted/50 border-b border-border text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          <span>Actor</span>
          <span>Action</span>
          <span>Details</span>
          <span>Target</span>
          <span>When</span>
        </div>
        <div className="max-h-[600px] overflow-y-auto divide-y divide-border">
          {filtered.map(a => {
            const actorPhone = String(a.actorPhone ?? '');
            const performedAtStr = a.performedAt
              ? (() => { try { return format(new Date(a.performedAt), 'MMM d, h:mm a'); } catch { return '—'; } })()
              : '—';
            return (
              <div key={a.id} className="grid sm:grid-cols-[1.2fr_0.8fr_1.5fr_1fr_0.7fr] gap-2 px-4 py-3 hover:bg-muted/30 transition-colors items-start text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">{String(a.actorName ?? '')}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <RoleBadge role={String(a.actorRole ?? 'Member')} />
                  </div>
                  {actorPhone && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Phone size={10} /> {actorPhone}
                    </p>
                  )}
                </div>
                <div>
                  <Badge variant="outline" className="text-xs font-medium">{String(a.action ?? '')}</Badge>
                </div>
                <p className="text-muted-foreground text-xs leading-relaxed">{String(a.details ?? '')}</p>
                <div className="min-w-0">
                  {a.targetType && (
                    <p className="text-xs text-muted-foreground truncate">
                      <span className="font-medium text-foreground">{String(a.targetType)}:</span> {String(a.targetName ?? '')}
                    </p>
                  )}
                </div>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock size={10} /> {performedAtStr}
                </p>
              </div>
            );
          })}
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
        const role = String(u.role ?? 'Member');
        if (roleFilter !== 'all' && role !== roleFilter) return false;
        if (search) {
          const q = search.toLowerCase();
          return String(u.email ?? '').toLowerCase().includes(q) ||
            String(u.firstName ?? '').toLowerCase().includes(q) ||
            String(u.lastName ?? '').toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        const order: Record<string, number> = { 'Super Admin': 0, Admin: 1, Member: 2 };
        return (order[String(a.role ?? 'Member')] ?? 9) - (order[String(b.role ?? 'Member')] ?? 9);
      }),
    [users, search, roleFilter]
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowUpDown size={16} className="text-primary" />
            Users ({users.length})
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
              const firstName = String(u.firstName ?? '');
              const lastName = String(u.lastName ?? '');
              const name = [firstName, lastName].filter(Boolean).join(' ') || '—';
              const isSelf = u.id === currentUserId;
              const role = String(u.role ?? 'Member');
              const canChange = !isSelf && role !== 'Super Admin';
              const phone = String(u.phone ?? '');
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
                    <p className="text-xs text-muted-foreground truncate">{String(u.email ?? '')}</p>
                    {phone && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Phone size={10} /> {phone}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0">
                    {canChange ? (
                      <Select value={role} onValueChange={v => onChangeRole(u, v)}>
                        <SelectTrigger className="h-8 w-[110px] text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Member">Member</SelectItem>
                          <SelectItem value="Admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <RoleBadge role={role} />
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

/* ─── Tab Config ─── */
const TAB_OPTIONS = [
  { value: 'roles', label: '🔄 Change Roles' },
  { value: 'admin-activity', label: '🛡️ Admin Activities' },
  { value: 'volunteer-activity', label: '🤝 Volunteer Activities' },
];

/* ─── Main Page ─── */
export default function SuperAdminPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('roles');
  const [confirmDialog, setConfirmDialog] = useState<{ user: UserRecord; newRole: string } | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const loadData = () => {
    setLoading(true);
    superAdminGetDashboard({ activityLimit: 100 })
      .then(d => { setData(d); setLoaded(true); })
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  };

  const adminActivities = useMemo(() =>
    (data?.activities ?? []).filter(a => {
      const r = String(a.actorRole ?? '').toLowerCase();
      return r === 'admin' || r === 'super admin';
    }),
    [data?.activities]
  );

  const volunteerActivities = useMemo(() =>
    (data?.activities ?? []).filter(a => {
      const r = String(a.actorRole ?? '').toLowerCase();
      return r.includes('volunteer') || r === 'member';
    }),
    [data?.activities]
  );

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

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Crown size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Super Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Manage roles and monitor admin &amp; volunteer activities</p>
        </div>
      </div>

      {/* Stats — only show after load */}
      {loaded && data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6 mb-6">
          <StatCard icon={<Users size={20} className="text-primary" />} label="Total Users" value={data.stats.totalUsers} color="bg-primary/10" />
          <StatCard icon={<Shield size={20} className="text-primary" />} label="Admins" value={data.stats.admins} color="bg-primary/10" />
          <StatCard icon={<UserCog size={20} className="text-primary" />} label="Approved Members" value={data.stats.totalApprovedMembers} color="bg-primary/10" />
          <StatCard icon={<Clock size={20} className="text-primary" />} label="Pending" value={data.stats.pendingMembers} color="bg-accent" />
        </div>
      )}

      {/* Tabs — Admin Panel grid style */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        {/* Mobile: dropdown */}
        <div className="md:hidden mb-4">
          <Select value={activeTab} onValueChange={setActiveTab}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TAB_OPTIONS.map(t => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Desktop: tab strip */}
        <TabsList className="hidden md:flex flex-wrap h-auto gap-1 mb-6 p-1">
          {TAB_OPTIONS.map(t => (
            <TabsTrigger key={t.value} value={t.value} className="text-xs">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Change Roles */}
        <TabsContent value="roles">
          <SectionHeader
            title="Change Member Roles"
            description="Promote a Member to Admin or demote an Admin to Member."
            onRefresh={loadData}
            loading={loading}
          />
          {!loaded ? (
            <LoadPrompt
              label="Load User Roles"
              description="Click below to fetch all users and their current roles."
              onLoad={loadData}
              loading={loading}
            />
          ) : (
            <ChangeRolePanel
              users={data?.users ?? []}
              currentUserId={user.id}
              onChangeRole={(u, newRole) => setConfirmDialog({ user: u, newRole })}
              loading={loading}
            />
          )}
        </TabsContent>

        {/* Admin Activities */}
        <TabsContent value="admin-activity">
          <SectionHeader
            title="Admin Activity Monitor"
            description="Track actions by Admins — member deletions, story reviews, role changes, and more."
            onRefresh={loadData}
            loading={loading}
          />
          {!loaded ? (
            <LoadPrompt
              label="Load Admin Activities"
              description="Click below to fetch admin activity logs."
              onLoad={loadData}
              loading={loading}
            />
          ) : (
            <ActivityGrid activities={adminActivities} title="Admin Activities" emptyText="No admin activities recorded yet." />
          )}
        </TabsContent>

        {/* Volunteer Activities */}
        <TabsContent value="volunteer-activity">
          <SectionHeader
            title="Volunteer Activity Monitor"
            description="Track actions by Volunteers — form submission reviews, notes, phone number views, and more."
            onRefresh={loadData}
            loading={loading}
          />
          {!loaded ? (
            <LoadPrompt
              label="Load Volunteer Activities"
              description="Click below to fetch volunteer activity logs."
              onLoad={loadData}
              loading={loading}
            />
          ) : (
            <ActivityGrid activities={volunteerActivities} title="Volunteer Activities" emptyText="No volunteer activities recorded yet." />
          )}
        </TabsContent>
      </Tabs>

      {/* Role Change Confirmation */}
      <AlertDialog open={!!confirmDialog} onOpenChange={open => { if (!changing && !open) setConfirmDialog(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change User Role?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>
                  You are about to change the role of <strong>{String(confirmDialog?.user?.email ?? '')}</strong> from{' '}
                  <strong>{String(confirmDialog?.user?.role ?? 'Member')}</strong> to <strong>{String(confirmDialog?.newRole ?? '')}</strong>.
                </p>
                {confirmDialog?.newRole === 'Admin' && (
                  <p className="mt-2 text-destructive font-medium">
                    This will grant them full Admin Panel access.
                  </p>
                )}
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
