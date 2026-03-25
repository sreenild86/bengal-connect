import { useEffect, useState, useCallback } from 'react';
import { getTournaments, adminGetBudgetExpenses, adminSaveBudgetExpense, adminDeleteBudgetExpense } from 'zite-endpoints-sdk';
import type { AdminGetBudgetExpensesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, IndianRupee, TrendingUp, TrendingDown, Wallet, Search, Trophy } from 'lucide-react';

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
      {/* Tournament Selector */}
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

      {/* Budget Table for selected tournament */}
      {selectedTournament && (
        <TournamentBudgetTable
          key={selectedTournament}
          tournamentName={selectedTournament}
          isAdmin={isAdmin}
        />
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
    catch { toast.error('Failed to delete'); }
    setDeleting(null);
  };

  const filtered = items.filter(i => {
    if (!search) return true;
    const q = search.toLowerCase();
    return i.title.toLowerCase().includes(q) || i.category.toLowerCase().includes(q);
  });

  const fmt = (n: number) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SummaryCard icon={<TrendingUp size={18} className="text-green-600" />} label="Total Budget" value={fmt(summary.totalBudget)} bg="bg-green-50 border-green-200" />
        <SummaryCard icon={<TrendingDown size={18} className="text-red-500" />} label="Total Expenses" value={fmt(summary.totalExpenses)} bg="bg-red-50 border-red-200" />
        <SummaryCard icon={<Wallet size={18} className="text-primary" />} label="Balance" value={fmt(summary.balance)} bg={summary.balance >= 0 ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200'} />
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px] max-w-[240px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" className="pl-8 h-9 text-sm" />
        </div>
        <div className="flex-1" />
        {isAdmin && (
          <Button size="sm" className="gap-1.5" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus size={14} /> Add Entry
          </Button>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-xl text-muted-foreground">
          <IndianRupee size={32} className="mx-auto mb-2 opacity-30" />
          <p className="text-sm">No budget or expense entries for this tournament.</p>
          {isAdmin && <p className="text-xs mt-1">Click "Add Entry" to get started.</p>}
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
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => (
                <tr key={item.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{item.title}</p>
                    {item.description && <p className="text-xs text-muted-foreground line-clamp-1">{item.description}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${item.type === 'Budget' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                      {item.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{item.category || '—'}</td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-foreground">{fmt(item.amount)}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{item.date ? new Date(item.date + 'T00:00:00').toLocaleDateString('en-IN') : '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={item.status} /></td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setEditing(item); setFormOpen(true); }}><Pencil size={13} /></Button>
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => setDeleting(item)}><Trash2 size={13} /></Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Form Dialog */}
      {formOpen && (
        <TournamentBudgetForm
          item={editing}
          tournamentName={tournamentName}
          onClose={() => setFormOpen(false)}
          onSaved={() => { setFormOpen(false); load(); }}
        />
      )}

      {/* Delete Confirm */}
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
    </div>
  );
}

function TournamentBudgetForm({ item, tournamentName, onClose, onSaved }: { item: Item | null; tournamentName: string; onClose: () => void; onSaved: () => void }) {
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
      await adminSaveBudgetExpense({
        id: item?.id,
        title: title.trim(),
        description,
        amount: parseFloat(amount),
        type,
        category,
        relatedTo: 'Sports / Tournament',
        referenceName: tournamentName,
        date,
        status,
      });
      toast.success(item ? 'Updated' : 'Created');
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
        <div className="space-y-3 pt-2">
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
                  <SelectItem value="Approved">Approved</SelectItem>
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
            {saving ? 'Saving…' : item ? 'Update' : 'Create'}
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

function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = {
    Planned: 'bg-blue-100 text-blue-700',
    Approved: 'bg-green-100 text-green-700',
    Spent: 'bg-amber-100 text-amber-700',
    Cancelled: 'bg-gray-100 text-gray-500',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c[status] ?? 'bg-muted text-muted-foreground'}`}>{status}</span>;
}
