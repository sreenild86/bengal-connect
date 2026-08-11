import { useEffect, useState, useCallback } from 'react';
import { getTournaments, adminGetBudgetExpenses, adminSaveBudgetExpense, adminDeleteBudgetExpense, adminApproveBudgetExpense } from 'zitejs/api';
import type { AdminGetBudgetExpensesOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, IndianRupee, TrendingUp, TrendingDown, Wallet, Search, Trophy, CheckCircle2, XCircle, Clock, ShieldCheck } from 'lucide-react';

type Item = AdminGetBudgetExpensesOutputType['items'][0];
type Tournament = { id: string; name: string; status: string };

export default function SportsBudgetPanel({ isAdmin }: { isAdmin: boolean }) {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<string>('');
  const [loadingTournaments, setLoadingTournaments] = useState(true);

  useEffect(() => {
    getTournaments({ includeAll: true }).then(res => {
      const list = res.tournaments.map((t: any) => ({ id: t.id, name: t.tournamentName, status: t.status }));
      setTournaments(list);
      if (list.length > 0) setSelectedTournament(list[0].name);
    }).catch(() => toast.error('Failed to load tournaments'))
      .finally(() => setLoadingTournaments(false));
  }, []);

  if (loadingTournaments) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;

  if (tournaments.length === 0) {
    return (
      <div className="text-center py-16 border border-dashed rounded-xl text-muted-foreground">
        <Trophy size={36} className="mx-auto mb-3 opacity-30" />
        <p className="text-sm">No tournaments found. Create a tournament first.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!isAdmin && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary flex items-center gap-2">
          <ShieldCheck size={16} />
          You can add budget entries. They will be sent to Admin for approval before they take effect.
        </div>
      )}
      <div>
        <label className="text-xs font-semibold text-muted-foreground mb-1.5 block">Select Tournament</label>
        <Select value={selectedTournament} onValueChange={setSelectedTournament}>
          <SelectTrigger className="w-full sm:w-[320px]">
            <SelectValue placeholder="Choose a tournament" />
          </SelectTrigger>
          <SelectContent>
            {tournaments.map(t => (
              <SelectItem key={t.id} value={t.name}>
                <span className="flex items-center gap-2">
                  <Trophy size={13} className="text-primary" />
                  {t.name}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ml-1 ${
                    t.status === 'In Progress' ? 'bg-green-100 text-green-700' :
                    t.status === 'Registration Open' ? 'bg-blue-100 text-blue-700' :
                    'bg-muted text-muted-foreground'
                  }`}>{t.status}</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedTournament && (
        <TournamentBudgetTable key={selectedTournament} tournamentName={selectedTournament} isAdmin={isAdmin} />
      )}
    </div>
  );
}

function TournamentBudgetTable({ tournamentName, isAdmin }: { tournamentName: string; isAdmin: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [summary, setSummary] = useState({ totalBudget: 0, totalExpenses: 0, balance: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [rejecting, setRejecting] = useState<Item | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGetBudgetExpenses({ relatedTo: 'sports', referenceName: tournamentName });
      setItems(res.items);
      setSummary(res.summary);
    } catch { toast.error('Failed to load budget data'); }
    finally { setLoading(false); }
  }, [tournamentName]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!deleting) return;
    try { await adminDeleteBudgetExpense({ id: deleting.id }); toast.success('Deleted'); load(); }
    catch (e: any) { toast.error(e.message || 'Failed to delete'); }
    setDeleting(null);
  };

  const handleApprove = async (id: string) => {
    setActionLoading(id);
    try { await adminApproveBudgetExpense({ id, action: 'approve' }); toast.success('Entry approved'); load(); }
    catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setActionLoading(null); }
  };

  const handleReject = async () => {
    if (!rejecting) return;
    setActionLoading(rejecting.id);
    try { await adminApproveBudgetExpense({ id: rejecting.id, action: 'reject', rejectionReason }); toast.success('Entry rejected'); load(); }
    catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setActionLoading(null); setRejecting(null); setRejectionReason(''); }
  };

  const filtered = items.filter(i => {
    if (!search) return true;
    const q = search.toLowerCase();
    return i.title.toLowerCase().includes(q) || i.category.toLowerCase().includes(q) || i.submittedBy.toLowerCase().includes(q);
  });

  const pendingCount = items.filter(i => i.approvalStatus === 'Pending Approval').length;
  const fmt = (n: number) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SummaryCard icon={<TrendingUp size={18} className="text-green-600" />} label="Total Budget (Approved)" value={fmt(summary.totalBudget)} bg="bg-green-50 border-green-200" />
        <SummaryCard icon={<TrendingDown size={18} className="text-red-500" />} label="Total Expenses (Approved)" value={fmt(summary.totalExpenses)} bg="bg-red-50 border-red-200" />
        <SummaryCard icon={<Wallet size={18} className="text-primary" />} label="Balance" value={fmt(summary.balance)} bg={summary.balance >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'} />
      </div>

      {isAdmin && pendingCount > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 flex items-center gap-2">
          <Clock size={15} /> {pendingCount} entr{pendingCount === 1 ? 'y' : 'ies'} pending your approval
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px] max-w-[240px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" className="pl-8 h-9 text-sm" />
        </div>
        <div className="flex-1" />
        <Button size="sm" className="gap-1.5" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus size={14} /> Add Entry
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-xl text-muted-foreground">
          <IndianRupee size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">No budget or expense entries for this tournament.</p>
          <p className="text-xs mt-1">Click &quot;Add Entry&quot; to get started.</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-x-auto bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Title</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Category</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">Amount</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Approval</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Status</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => (
                <BudgetRow key={item.id} item={item} isAdmin={isAdmin} actionLoading={actionLoading}
                  onEdit={() => { setEditing(item); setFormOpen(true); }}
                  onDelete={() => setDeleting(item)}
                  onApprove={() => handleApprove(item.id)}
                  onReject={() => { setRejecting(item); setRejectionReason(''); }}
                  fmt={fmt} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <BudgetFormDialog item={editing} tournamentName={tournamentName} isAdmin={isAdmin}
          onClose={() => setFormOpen(false)} onSaved={() => { setFormOpen(false); load(); }} />
      )}

      <AlertDialog open={!!deleting} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &quot;{deleting?.title}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Rejection dialog */}
      <Dialog open={!!rejecting} onOpenChange={o => !o && setRejecting(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Reject &quot;{rejecting?.title}&quot;</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Reason (optional)</label>
              <Textarea value={rejectionReason} onChange={e => setRejectionReason(e.target.value)} placeholder="Why is this being rejected?" rows={3} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setRejecting(null)}>Cancel</Button>
              <Button className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleReject}
                disabled={actionLoading === rejecting?.id}>
                {actionLoading === rejecting?.id ? 'Rejecting…' : 'Reject'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BudgetRow({ item, isAdmin, actionLoading, onEdit, onDelete, onApprove, onReject, fmt }: {
  item: Item; isAdmin: boolean; actionLoading: string | null;
  onEdit: () => void; onDelete: () => void; onApprove: () => void; onReject: () => void;
  fmt: (n: number) => string;
}) {
  const canEdit = isAdmin || item.approvalStatus !== 'Approved';
  const canDelete = isAdmin || item.approvalStatus !== 'Approved';

  return (
    <tr className={`border-t border-border hover:bg-muted/30 transition-colors ${item.approvalStatus === 'Pending Approval' ? 'bg-amber-50/30' : item.approvalStatus === 'Rejected' ? 'bg-red-50/20' : ''}`}>
      <td className="px-4 py-3">
        <p className="font-medium text-foreground">{item.title}</p>
        {item.description && <p className="text-xs text-muted-foreground line-clamp-1">{item.description}</p>}
        <p className="text-[11px] text-muted-foreground mt-0.5">by {item.submittedBy || 'Admin'}</p>
      </td>
      <td className="px-4 py-3">
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${item.type === 'Budget' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
          {item.type}
        </span>
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{item.category || '—'}</td>
      <td className="px-4 py-3 text-right font-mono font-medium text-foreground">{fmt(item.amount)}</td>
      <td className="px-4 py-3">
        <ApprovalBadge status={item.approvalStatus} />
        {item.approvalStatus === 'Rejected' && item.rejectionReason && (
          <p className="text-[10px] text-destructive mt-0.5 line-clamp-1" title={item.rejectionReason}>⚠ {item.rejectionReason}</p>
        )}
        {item.approvalStatus === 'Approved' && item.approvedBy && (
          <p className="text-[10px] text-muted-foreground mt-0.5">by {item.approvedBy}</p>
        )}
      </td>
      <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
      <td className="px-4 py-3 text-right">
        <div className="flex gap-1 justify-end flex-wrap">
          {isAdmin && item.approvalStatus === 'Pending Approval' && (
            <>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-green-600" disabled={actionLoading === item.id} onClick={onApprove}>
                <CheckCircle2 size={11} /> Approve
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1 text-red-500" disabled={actionLoading === item.id} onClick={onReject}>
                <XCircle size={11} /> Reject
              </Button>
            </>
          )}
          {canEdit && <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={onEdit}><Pencil size={13} /></Button>}
          {canDelete && <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={onDelete}><Trash2 size={13} /></Button>}
        </div>
      </td>
    </tr>
  );
}

function BudgetFormDialog({ item, tournamentName, isAdmin, onClose, onSaved }: {
  item: Item | null; tournamentName: string; isAdmin: boolean; onClose: () => void; onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState(item?.title || '');
  const [description, setDescription] = useState(item?.description || '');
  const [amount, setAmount] = useState(item?.amount?.toString() || '');
  const [type, setType] = useState<'Budget' | 'Expense'>(item?.type as any || 'Expense');
  const [category, setCategory] = useState(item?.category || '');
  const [date, setDate] = useState(item?.date || '');
  const [status, setStatus] = useState(item?.status || 'Planned');

  const handleSubmit = async () => {
    if (!title.trim() || !amount) { toast.error('Title and amount are required'); return; }
    setSaving(true);
    try {
      const res = await adminSaveBudgetExpense({
        id: item?.id, title: title.trim(), description, amount: parseFloat(amount), type, category,
        relatedTo: 'Sports / Tournament', referenceName: tournamentName, date, status,
      });
      if (res.approvalStatus === 'Pending Approval') {
        toast.success(item ? 'Updated — pending admin approval' : 'Submitted for admin approval');
      } else {
        toast.success(item ? 'Updated' : 'Created');
      }
      onSaved();
    } catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? 'Edit' : 'Add'} Entry — {tournamentName}</DialogTitle>
        </DialogHeader>
        {!isAdmin && (
          <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-2">
            Your entry will be submitted for admin approval before it takes effect.
          </p>
        )}
        <div className="space-y-3 pt-1">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Title *</label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Ground booking" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Description</label>
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional details" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Type *</label>
              <Select value={type} onValueChange={v => setType(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Budget">Budget</SelectItem>
                  <SelectItem value="Expense">Expense</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Amount (₹) *</label>
              <Input type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Category</label>
              <Select value={category || 'none'} onValueChange={v => setCategory(v === 'none' ? '' : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="Venue">Venue</SelectItem>
                  <SelectItem value="Food & Catering">Food & Catering</SelectItem>
                  <SelectItem value="Transport">Transport</SelectItem>
                  <SelectItem value="Equipment">Equipment</SelectItem>
                  <SelectItem value="Prizes & Awards">Prizes & Awards</SelectItem>
                  <SelectItem value="Marketing">Marketing</SelectItem>
                  <SelectItem value="Miscellaneous">Miscellaneous</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Status</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Planned">Planned</SelectItem>
                  {isAdmin && <SelectItem value="Approved">Approved</SelectItem>}
                  <SelectItem value="Spent">Spent</SelectItem>
                  <SelectItem value="Cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Date</label>
            <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <Button className="w-full" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Saving…' : isAdmin ? (item ? 'Update' : 'Create') : (item ? 'Resubmit for Approval' : 'Submit for Approval')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SummaryCard({ icon, label, value, bg }: { icon: React.ReactNode; label: string; value: string; bg: string }) {
  return (
    <div className={`rounded-xl border p-4 flex items-center gap-3 ${bg}`}>
      <div className="w-10 h-10 rounded-lg bg-white/80 flex items-center justify-center">{icon}</div>
      <div>
        <p className="text-lg font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function ApprovalBadge({ status }: { status: string }) {
  const c: Record<string, string> = {
    'Pending Approval': 'bg-amber-100 text-amber-700',
    'Approved': 'bg-green-100 text-green-700',
    'Rejected': 'bg-red-100 text-red-600',
  };
  const icons: Record<string, React.ReactNode> = {
    'Pending Approval': <Clock size={10} />,
    'Approved': <CheckCircle2 size={10} />,
    'Rejected': <XCircle size={10} />,
  };
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${c[status] ?? 'bg-muted text-muted-foreground'}`}>
      {icons[status]} {status}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = {
    Planned: 'bg-blue-100 text-blue-700',
    Approved: 'bg-green-100 text-green-700',
    Spent: 'bg-amber-100 text-amber-700',
    Cancelled: 'bg-gray-100 text-gray-500',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c[status] ?? 'bg-muted text-muted-foreground'}`}>{status}</span>;
}
