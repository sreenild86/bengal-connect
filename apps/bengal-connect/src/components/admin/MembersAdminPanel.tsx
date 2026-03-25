import { useState } from 'react';
import { adminGetMembers, adminUpdateMemberStatus, adminDeleteMember } from 'zite-endpoints-sdk';
import type { AdminGetMembersOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckCircle2, XCircle, Clock, Trash2, Eye, RefreshCw, Download, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import AdminTable from '@/components/admin/AdminTable';

type Member = AdminGetMembersOutputType['members'][0];

const statusConfig = {
  Pending: { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock },
  Verifying: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: Mail },
  Approved: { color: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
  Rejected: { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle },
};

const MEMBER_COLUMNS = ['fullName', 'status', 'email', 'phone', 'profession', 'hometown', 'registeredAt'];
const MEMBER_LABELS: Record<string, string> = {
  fullName: 'Name',
  status: 'Status',
  email: 'Email',
  phone: 'Phone',
  profession: 'Profession',
  hometown: 'Hometown',
  neighborhoodInBengaluru: 'Neighborhood',
  dateOfBirth: 'Date of Birth',
  aboutMe: 'About',
  interests: 'Interests',
  registeredAt: 'Registered',
};

export default function MembersAdminPanel() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [viewing, setViewing] = useState<Member | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetMembers({});
      setMembers(res.members);
      setLoaded(true);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: string, status: 'Pending' | 'Approved' | 'Rejected') => {
    try {
      await adminUpdateMemberStatus({ id, status });
      setMembers(prev => prev.map(m => m.id === id ? { ...m, status } : m));
      toast.success(`Member ${status.toLowerCase()}`);
    } catch {
      toast.error('Failed to update status');
    }
  };

  const exportToExcel = () => {
    if (members.length === 0) { toast.error('No members to export.'); return; }
    const headers = ['Full Name', 'Email', 'Phone', 'Date of Birth', 'Hometown', 'Neighborhood in Bengaluru', 'Profession', 'About Me', 'Interests', 'Status', 'Registered At'];
    const escape = (val?: string) => {
      if (!val) return '';
      const str = String(val).replace(/"/g, '""');
      return str.includes(',') || str.includes('\n') || str.includes('"') ? `"${str}"` : str;
    };
    const rows = members.map(m => [
      escape(m.fullName), escape(m.email), escape(m.phone),
      escape(m.dateOfBirth ? format(new Date(m.dateOfBirth), 'yyyy-MM-dd') : undefined),
      escape(m.hometown), escape(m.neighborhoodInBengaluru), escape(m.profession),
      escape(m.aboutMe), escape(m.interests?.join('; ')), escape(m.status),
      escape(m.registeredAt ? format(new Date(m.registeredAt), 'yyyy-MM-dd HH:mm') : undefined),
    ].join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BBB_Members_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${members.length} members to Excel-compatible CSV`);
  };

  const deleteMember = async (id: string) => {
    try {
      await adminDeleteMember({ id });
      setMembers(prev => prev.filter(m => m.id !== id));
      toast.success('Member deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  if (!loaded) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
        <p className="text-muted-foreground">Click below to load member registrations.</p>
        <Button onClick={load} disabled={loading}>
          {loading ? 'Loading...' : 'Load Members'}
        </Button>
      </div>
    );
  }

  const counts = {
    total: members.length,
    verifying: members.filter(m => m.status === 'Verifying').length,
    pending: members.filter(m => m.status === 'Pending').length,
    approved: members.filter(m => m.status === 'Approved').length,
  };

  const rows = members.map(m => ({ ...m } as Record<string, unknown>));

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div className="flex gap-3 text-sm flex-wrap">
          <span className="px-2 py-1 rounded bg-muted text-muted-foreground">{counts.total} total</span>
          {counts.verifying > 0 && <span className="px-2 py-1 rounded bg-blue-100 text-blue-800">{counts.verifying} verifying</span>}
          <span className="px-2 py-1 rounded bg-yellow-100 text-yellow-800">{counts.pending} pending</span>
          <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-800">{counts.approved} approved</span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportToExcel} disabled={members.length === 0}>
            <Download size={14} className="mr-1" />Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} className={`mr-1 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>
      </div>

      <AdminTable
        rows={rows}
        columns={MEMBER_COLUMNS}
        labels={MEMBER_LABELS}
        onEdit={row => setViewing(members.find(m => m.id === row.id) ?? null)}
        onDelete={deleteMember}
        extraActions={row => (
          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={() => setViewing(members.find(m => m.id === row.id) ?? null)}
            title="View details">
            <Eye size={13} />
          </Button>
        )}
      />

      {/* Detail Modal */}
      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{viewing?.fullName}</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 text-sm">
              {(() => {
                const cfg = statusConfig[viewing.status as keyof typeof statusConfig] ?? statusConfig.Pending;
                const Icon = cfg.icon;
                return (
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium flex items-center gap-1 ${cfg.color}`}>
                      <Icon size={11} />{viewing.status}
                    </span>
                  </div>
                );
              })()}
              <DetailRow label="Email" value={viewing.email} />
              <DetailRow label="Phone" value={viewing.phone} />
              <DetailRow label="Date of Birth" value={viewing.dateOfBirth ? format(new Date(viewing.dateOfBirth), 'MMMM d, yyyy') : undefined} />
              <DetailRow label="Hometown" value={viewing.hometown} />
              <DetailRow label="Neighborhood" value={viewing.neighborhoodInBengaluru} />
              <DetailRow label="Profession" value={viewing.profession} />
              {viewing.aboutMe && (
                <div>
                  <p className="text-muted-foreground text-xs uppercase tracking-wide mb-1">About</p>
                  <p className="text-foreground">{viewing.aboutMe}</p>
                </div>
              )}
              {viewing.interests && viewing.interests.length > 0 && (
                <div>
                  <p className="text-muted-foreground text-xs uppercase tracking-wide mb-1">Interests</p>
                  <div className="flex flex-wrap gap-1">
                    {viewing.interests.map(i => <Badge key={i} variant="secondary">{i}</Badge>)}
                  </div>
                </div>
              )}
              <DetailRow label="Registered" value={viewing.registeredAt ? format(new Date(viewing.registeredAt), 'PPP') : undefined} />
              <div className="pt-2 flex gap-2">
                {viewing.status !== 'Approved' && (
                  <Button size="sm" className="flex-1" onClick={() => { updateStatus(viewing.id, 'Approved'); setViewing(null); }}>
                    ✓ Approve
                  </Button>
                )}
                {viewing.status !== 'Rejected' && (
                  <Button size="sm" variant="outline" className="flex-1 text-destructive border-destructive"
                    onClick={() => { updateStatus(viewing.id, 'Rejected'); setViewing(null); }}>
                    ✗ Reject
                  </Button>
                )}
              </div>
              <div className="pt-1">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost" className="w-full text-muted-foreground hover:text-destructive">
                      <Trash2 size={14} className="mr-1" />Delete Registration
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Registration?</AlertDialogTitle>
                      <AlertDialogDescription>This will permanently remove {viewing.fullName}'s registration.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => { deleteMember(viewing.id); setViewing(null); }}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex gap-2">
      <span className="text-muted-foreground w-28 shrink-0">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}
