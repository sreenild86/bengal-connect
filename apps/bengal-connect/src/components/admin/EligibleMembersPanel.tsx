import { useState, useCallback } from 'react';
import { superAdminGetEligibleMembers } from 'zite-endpoints-sdk';
import type { SuperAdminGetEligibleMembersOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Users, Download, RefreshCw, Search, ShieldCheck } from 'lucide-react';

type TaggedMember = SuperAdminGetEligibleMembersOutputType['members'][0];
type RoleDef = SuperAdminGetEligibleMembersOutputType['availableRoles'][0];

const COLOR_HEX: Record<string, string> = {
  red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e',
  teal: '#14b8a6', blue: '#3b82f6', purple: '#a855f7', pink: '#ec4899', gray: '#6b7280',
};

function RolePill({ name, color }: { name: string; color?: string }) {
  const hex = COLOR_HEX[color ?? 'gray'] ?? COLOR_HEX.gray;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border border-border bg-card">
      <span className="rounded-full shrink-0" style={{ width: 6, height: 6, backgroundColor: hex }} />
      {name}
    </span>
  );
}

export default function EligibleMembersPanel() {
  const [data, setData] = useState<SuperAdminGetEligibleMembersOutputType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async (filter: string) => {
    setLoading(true);
    try {
      const res = await superAdminGetEligibleMembers({ roleFilter: filter });
      setData(res);
      setLoaded(true);
    } catch { toast.error('Failed to load members'); }
    finally { setLoading(false); }
  }, []);

  const refresh = () => fetchData(roleFilter);
  const handleFilterChange = (val: string) => { setRoleFilter(val); if (loaded) fetchData(val); };

  if (!loaded) {
    return (
      <Card>
        <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Users size={24} className="text-primary" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Member Lists</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              Shows all BBB members who have been assigned custom roles via the Admin Panel → Role Management.
              These members are eligible for coupon assignment.
            </p>
          </div>
          <Button onClick={() => fetchData(roleFilter)} disabled={loading} className="gap-2">
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            {loading ? 'Loading…' : 'Load Members'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const members = data?.members ?? [];
  const availableRoles = data?.availableRoles ?? [];

  // Build a color map for quick lookup
  const roleColorMap: Record<string, string> = {};
  availableRoles.forEach(r => { roleColorMap[r.name] = r.color; });

  // Count per role
  const roleCounts: Record<string, number> = {};
  availableRoles.forEach(r => { roleCounts[r.name] = 0; });
  members.forEach(m => m.roles.forEach(r => { roleCounts[r] = (roleCounts[r] ?? 0) + 1; }));

  // Client-side search filter
  const filtered = search.trim()
    ? members.filter(m => {
        const q = search.toLowerCase();
        return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.phone.includes(search);
      })
    : members;

  return (
    <div className="space-y-4">
      {/* Role counts */}
      <div className="flex flex-wrap gap-2">
        <CountChip label="Total Members" value={members.length} color="gray" active={roleFilter === 'all'} onClick={() => handleFilterChange('all')} />
        {availableRoles.map(r => (
          <CountChip key={r.name} label={r.name} value={roleCounts[r.name] ?? 0} color={r.color} active={roleFilter === r.name} onClick={() => handleFilterChange(r.name)} />
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 gap-1.5 text-xs ml-auto">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      {/* Info banner */}
      <div className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground flex items-start gap-2">
        <ShieldCheck size={14} className="shrink-0 mt-0.5 text-primary" />
        <span>
          Roles are assigned via <strong>Admin Panel → Role Management</strong>. Members with assigned roles automatically appear here and in the Coupon Console for coupon assignment.
        </span>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Member</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden sm:table-cell">Contact</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Roles</th>
              </tr>
            </thead>
            <tbody>
              {loading && filtered.length === 0 ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-t border-border"><td colSpan={3} className="px-3 py-2.5"><Skeleton className="h-5 w-full rounded" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-center py-10 text-muted-foreground">
                    <Users size={28} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No members with assigned roles found.</p>
                    <p className="text-xs mt-1">Go to Admin Panel → Role Management to assign roles.</p>
                  </td>
                </tr>
              ) : filtered.map((m, i) => (
                <tr key={m.id} className={`border-t border-border transition-colors hover:bg-muted/30 ${i % 2 !== 0 ? 'bg-muted/20' : ''}`}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {m.profilePhoto ? (
                        <img src={m.profilePhoto} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                          {m.name ? m.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
                        </div>
                      )}
                      <span className="font-medium text-foreground truncate max-w-[180px]">{m.name || '—'}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 hidden sm:table-cell">
                    <p className="text-xs text-muted-foreground truncate max-w-[180px]">{m.email}</p>
                    {m.phone && <p className="text-[10px] text-muted-foreground">{m.phone}</p>}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {m.roles.map(role => (
                        <RolePill key={role} name={role} color={roleColorMap[role]} />
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Showing {filtered.length} of {members.length} member(s) with roles</p>
    </div>
  );
}

/* ─── Role count chip ─── */
function CountChip({ label, value, color, active, onClick }: {
  label: string; value: number; color: string; active: boolean; onClick: () => void;
}) {
  const hex = COLOR_HEX[color] ?? COLOR_HEX.gray;
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
        active ? 'border-primary bg-primary/10 text-foreground shadow-sm' : 'border-border bg-card text-muted-foreground hover:bg-muted/30'
      }`}
    >
      <span className="rounded-full shrink-0" style={{ width: 7, height: 7, backgroundColor: hex }} />
      {label}
      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 ml-0.5">{value}</Badge>
    </button>
  );
}
