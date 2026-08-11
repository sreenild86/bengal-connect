import { useState, useCallback } from 'react';
import { superAdminGetCoupons, superAdminAssignCoupon } from 'zitejs/api';
import type { SuperAdminGetCouponsOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@project/components/ui/dialog';
import { toast } from 'sonner';
import { Search, RefreshCw, Download, Ticket, UserPlus, Tag, Calendar, Gift } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';

type Coupon = SuperAdminGetCouponsOutputType['coupons'][0];
type Member = SuperAdminGetCouponsOutputType['members'][0];

export default function CouponAssignPanel() {
  const [data, setData] = useState<SuperAdminGetCouponsOutputType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Used'>('Active');
  const [assignDialog, setAssignDialog] = useState<Coupon | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [filteredMembers, setFilteredMembers] = useState<Member[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [assigning, setAssigning] = useState(false);

  const fetchData = useCallback(async (filter: string) => {
    setLoading(true);
    try {
      const res = await superAdminGetCoupons({ statusFilter: filter as any });
      setData(res);
      setLoaded(true);
    } catch { toast.error('Failed to load coupons'); }
    finally { setLoading(false); }
  }, []);

  const refresh = () => fetchData(statusFilter);

  const handleFilterChange = (val: string) => {
    setStatusFilter(val as any);
    if (loaded) fetchData(val);
  };

  const openAssign = (coupon: Coupon) => {
    setAssignDialog(coupon);
    setMemberSearch('');
    setSelectedMember(null);
    setFilteredMembers(data?.members ?? []);
  };

  const debouncedMemberSearch = useDebouncedCallback((q: string) => {
    const all = data?.members ?? [];
    if (!q.trim()) { setFilteredMembers(all); return; }
    const lower = q.toLowerCase();
    setFilteredMembers(all.filter(m =>
      m.name.toLowerCase().includes(lower) ||
      m.email.toLowerCase().includes(lower) ||
      m.phone.includes(q)
    ));
  }, 300);

  const handleMemberSearchInput = (val: string) => {
    setMemberSearch(val);
    debouncedMemberSearch(val);
  };

  const handleAssign = async () => {
    if (!assignDialog || !selectedMember) return;
    setAssigning(true);
    try {
      const res = await superAdminAssignCoupon({
        couponId: assignDialog.id,
        memberName: selectedMember.name,
        memberEmail: selectedMember.email,
      });
      toast.success(res.message);
      setAssignDialog(null);
      refresh();
    } catch (e: any) { toast.error(e?.message ?? 'Failed to assign coupon'); }
    finally { setAssigning(false); }
  };

  if (!loaded) {
    return (
      <Card>
        <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Ticket size={24} className="text-primary" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Load Coupon Console</p>
            <p className="text-sm text-muted-foreground mt-1">Click below to fetch all discount coupons.</p>
          </div>
          <Button onClick={() => fetchData(statusFilter)} disabled={loading} className="gap-2">
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            {loading ? 'Loading…' : 'Load Coupons'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const coupons = data?.coupons ?? [];
  const activeCoupons = coupons.filter(c => c.status === 'Active');
  const usedCoupons = coupons.filter(c => c.status === 'Used');
  const assignedCount = activeCoupons.filter(c => c.assignedToName).length;
  const unassignedCount = activeCoupons.filter(c => !c.assignedToName).length;

  // Group by event
  const events = [...new Set(coupons.map(c => c.event).filter(Boolean))];

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat icon={<Ticket size={16} />} label="Total" value={coupons.length} color="bg-primary/10 text-primary" />
        <MiniStat icon={<Tag size={16} />} label="Active" value={activeCoupons.length} color="bg-emerald-500/10 text-emerald-600" />
        <MiniStat icon={<UserPlus size={16} />} label="Assigned" value={assignedCount} color="bg-blue-500/10 text-blue-600" />
        <MiniStat icon={<Gift size={16} />} label="Unassigned" value={unassignedCount} color="bg-amber-500/10 text-amber-600" />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <Select value={statusFilter} onValueChange={handleFilterChange}>
          <SelectTrigger className="w-[140px] h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="Active">Active Only</SelectItem>
            <SelectItem value="Used">Used Only</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 gap-1.5 text-xs">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      {/* Coupons by event */}
      {events.length > 0 ? events.map(eventName => {
        const eventCoupons = coupons.filter(c => c.event === eventName);
        return (
          <div key={eventName} className="space-y-2">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Calendar size={14} className="text-primary" />
              {eventName}
              <Badge variant="outline" className="text-[10px]">{eventCoupons.length} coupons</Badge>
            </h3>
            <CouponTable coupons={eventCoupons} onAssign={openAssign} loading={loading} />
          </div>
        );
      }) : (
        <CouponTable coupons={coupons} onAssign={openAssign} loading={loading} />
      )}

      {/* Assign Dialog */}
      <Dialog open={!!assignDialog} onOpenChange={open => { if (!assigning && !open) setAssignDialog(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus size={18} className="text-primary" />
              Assign Coupon
            </DialogTitle>
          </DialogHeader>

          {assignDialog && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold font-mono text-foreground">{assignDialog.couponCode}</span>
                  <Badge variant="outline" className="text-xs">₹{assignDialog.discountAmount >= 10000 ? 'FREE' : assignDialog.discountAmount}</Badge>
                </div>
                {assignDialog.event && <p className="text-xs text-muted-foreground">Event: {assignDialog.event}</p>}
                {assignDialog.assignedToName && (
                  <p className="text-xs text-amber-600">Currently assigned to: {assignDialog.assignedToName}</p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">Search Member</label>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Type name, email, or phone…"
                    value={memberSearch}
                    onChange={e => handleMemberSearchInput(e.target.value)}
                    className="pl-8"
                  />
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                {filteredMembers.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No members found</p>
                ) : filteredMembers.slice(0, 50).map(m => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMember(m)}
                    className={`w-full text-left px-3 py-2.5 flex items-center gap-3 transition-colors hover:bg-muted/50
                      ${selectedMember?.id === m.id ? 'bg-primary/10 border-l-2 border-l-primary' : ''}`}
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                      {m.name ? m.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{m.name || '—'}</p>
                      <p className="text-xs text-muted-foreground truncate">{m.email}</p>
                      {'category' in m && (m as any).category && (
                        <span className="text-[9px] text-muted-foreground">{(m as any).category}</span>
                      )}
                    </div>
                    {selectedMember?.id === m.id && (
                      <Badge className="shrink-0 text-[10px]">Selected</Badge>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignDialog(null)} disabled={assigning}>Cancel</Button>
            <Button onClick={handleAssign} disabled={!selectedMember || assigning} className="gap-1.5">
              {assigning ? <RefreshCw size={13} className="animate-spin" /> : <UserPlus size={13} />}
              {assigning ? 'Assigning…' : 'Assign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CouponTable({ coupons, onAssign, loading }: {
  coupons: Coupon[]; onAssign: (c: Coupon) => void; loading: boolean;
}) {
  return (
    <div className="rounded-xl border border-border overflow-hidden bg-card">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/60">
            <tr>
              <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Code</th>
              <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Amount</th>
              <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Status</th>
              <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Assigned To</th>
              <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden sm:table-cell">Valid Until</th>
              <th className="px-3 py-2.5 text-right font-semibold text-foreground text-xs uppercase tracking-wide w-24">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && coupons.length === 0 ? (
              Array(5).fill(0).map((_, i) => (
                <tr key={i} className="border-t border-border">
                  <td colSpan={6} className="px-3 py-2.5"><Skeleton className="h-5 w-full rounded" /></td>
                </tr>
              ))
            ) : coupons.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-muted-foreground">No coupons found.</td></tr>
            ) : coupons.map((c, i) => (
              <tr key={c.id} className={`border-t border-border transition-colors hover:bg-muted/30 ${i % 2 !== 0 ? 'bg-muted/20' : ''}`}>
                <td className="px-3 py-2.5">
                  <span className="font-mono font-bold text-foreground text-xs">{c.couponCode}</span>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-xs font-medium text-foreground">
                    {c.discountAmount >= 10000 ? '🎉 FREE' : `₹${c.discountAmount}`}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <Badge variant={c.status === 'Active' ? 'default' : 'secondary'} className="text-[10px]">
                    {c.status}
                  </Badge>
                </td>
                <td className="px-3 py-2.5">
                  {c.assignedToName ? (
                    <div>
                      <p className="text-xs font-medium text-foreground">{c.assignedToName}</p>
                      <p className="text-[10px] text-muted-foreground">{c.assignedToEmail}</p>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">Unassigned</span>
                  )}
                </td>
                <td className="px-3 py-2.5 hidden sm:table-cell">
                  <span className="text-xs text-muted-foreground">{c.validUntil || '—'}</span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  {c.status === 'Active' ? (
                    <Button size="sm" variant={c.assignedToName ? 'default' : 'outline'} onClick={() => onAssign(c)} className="h-7 text-xs gap-1">
                      <UserPlus size={11} /> {c.assignedToName ? 'Re-assign' : 'Assign'}
                    </Button>
                  ) : (
                    <span className="text-[10px] text-muted-foreground">
                      {c.usedByName && `Used by ${c.usedByName}`}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
        <div>
          <p className="text-lg font-bold text-foreground leading-none">{value}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
