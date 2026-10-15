import { useState, useCallback, useEffect } from 'react';
import { adminGetMembers, adminUpdateMemberStatus, adminDeleteMember, adminRunStaleCheck } from 'zitejs/api';
import type { AdminGetMembersOutputType, AdminRunStaleCheckOutputType } from 'zitejs/api';
import { useDebouncedCallback } from 'use-debounce';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Textarea } from '@project/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@project/components/ui/dialog';
import { CheckCircle2, XCircle, Clock, Trash2, RefreshCw, Download, Mail, Send, X, ShieldAlert, BellRing, PlayCircle } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import AdminTable from '@/components/admin/AdminTable';
import AdminGenderEditor from '@/components/admin/AdminGenderEditor';

type Member = AdminGetMembersOutputType['members'][0];

const statusConfig = {
  Pending:   { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock },
  Verifying: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: Mail },
  Approved:  { color: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: CheckCircle2 },
  Rejected:  { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle },
};

const MEMBER_COLUMNS = ['fullName', 'status', 'phone', 'email', 'profession', 'hometown', 'neighborhoodInBengaluru', 'registeredAt'];
const APPROVED_MEMBER_COLUMNS = ['fullName', 'status', 'joinedAs', 'phone', 'email', 'profession', 'hometown', 'neighborhoodInBengaluru', 'registeredAt'];
const MEMBER_LABELS: Record<string, string> = {
  fullName: 'Name', status: 'Status', phone: 'Phone', email: 'Email',
  profession: 'Profession', hometown: 'Hometown', neighborhoodInBengaluru: 'Place in Bengaluru',
  dateOfBirth: 'Date of Birth', aboutMe: 'About', interests: 'Interests', registeredAt: 'Registered',
  joinedAs: 'Joined As',
};

function toWhatsAppNumber(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return '91' + digits.slice(1);
  return digits.length >= 10 ? digits : null;
}

function defaultMsg(name: string, status: string): string {
  const safeName = name || 'there';
  if (status === 'Approved') {
    return `Hello ${safeName}! 🎉 Welcome to the Bongo Buddies in Bengaluru Community! Your membership has been approved. We are excited to have you with us!`;
  }
  return `Hello ${safeName}! 🙏 We have received your registration for the Bongo Buddies in Bengaluru Community. Your profile is currently under review.\n Please SIGN UP in https://bengaluru.bongobuddies.in/ with the same EMAIL ID and finish the email verification process. Thank you!`;
}

function buildWhatsAppHref(phone: string, msg: string): string | null {
  const num = toWhatsAppNumber(phone);
  if (!num) return null;
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
}

function WhatsAppBtn({ row }: { row: Record<string, unknown> }) {
  const msg = defaultMsg(row.fullName as string, row.status as string);
  const href = buildWhatsAppHref(row.phone as string, msg);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title="Send WhatsApp message"
      className="inline-flex items-center justify-center h-7 w-7 rounded-md hover:bg-muted transition-colors">
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-[#25D366]" xmlns="http://www.w3.org/2000/svg">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
    </a>
  );
}

// ── Broadcast Dialog ──────────────────────────────────────────────────────────
interface BroadcastDialogProps {
  open: boolean;
  onClose: () => void;
  members: Member[];
  defaultStatus: string;
}

function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 fill-[#25D366]" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  );
}

function BroadcastDialog({ open, onClose, members, defaultStatus }: BroadcastDialogProps) {
  const [useCustom, setUseCustom] = useState(false);
  const [customTemplate, setCustomTemplate] = useState('');
  const [step, setStep] = useState<'compose' | 'send'>('compose');

  // Reset to compose step when dialog opens/closes
  useEffect(() => {
    if (!open) { setStep('compose'); setCustomTemplate(''); setUseCustom(false); }
  }, [open]);

  function getMsg(m: Member): string {
    if (useCustom && customTemplate.trim()) {
      return customTemplate.replace(/\{\{name\}\}/gi, m.fullName ?? 'there');
    }
    return defaultMsg(m.fullName ?? '', defaultStatus);
  }

  const reachable = members.filter(m => !!toWhatsAppNumber(m.phone));
  const unreachable = members.filter(m => !toWhatsAppNumber(m.phone));

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WaIcon />
            Broadcast WhatsApp Message
          </DialogTitle>
        </DialogHeader>

        {step === 'compose' ? (
          <>
            <div className="space-y-4 py-1">
              {/* Recipients summary */}
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="px-2 py-1 rounded-full bg-green-100 text-green-800 border border-green-200 font-medium">
                  {reachable.length} reachable
                </span>
                {unreachable.length > 0 && (
                  <span className="px-2 py-1 rounded-full bg-muted text-muted-foreground border border-border font-medium">
                    {unreachable.length} no phone
                  </span>
                )}
              </div>

              {/* Recipient list */}
              <div className="max-h-28 overflow-y-auto rounded-lg border border-border bg-muted/20 p-2 space-y-1">
                {members.map(m => (
                  <div key={m.id} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{m.fullName}</span>
                    <span className={toWhatsAppNumber(m.phone) ? 'text-green-700' : 'text-muted-foreground'}>
                      {m.phone || '—'}
                    </span>
                  </div>
                ))}
              </div>

              {/* Message mode toggle */}
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground font-medium">Message:</span>
                <button onClick={() => setUseCustom(false)}
                  className={`text-xs px-3 py-1 rounded-full border transition-colors ${!useCustom ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}>
                  Default
                </button>
                <button onClick={() => setUseCustom(true)}
                  className={`text-xs px-3 py-1 rounded-full border transition-colors ${useCustom ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}>
                  Custom
                </button>
              </div>

              {useCustom ? (
                <div className="space-y-1.5">
                  <Textarea
                    value={customTemplate}
                    onChange={e => setCustomTemplate(e.target.value)}
                    placeholder={'Type your custom message here.\nUse {{name}} to personalise — it will be replaced with each member\'s name.'}
                    className="min-h-[110px] text-sm resize-none"
                  />
                  <p className="text-xs text-muted-foreground">
                    Tip: <code className="bg-muted px-1 rounded">{'{{name}}'}</code> is replaced with each member's name.
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {defaultMsg(members[0]?.fullName ?? 'there', defaultStatus)}
                  {members.length > 1 && <p className="mt-1 italic">…personalised for each recipient.</p>}
                </div>
              )}

              {unreachable.length > 0 && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  ⚠️ {unreachable.map(m => m.fullName).join(', ')} {unreachable.length === 1 ? 'has' : 'have'} no valid phone number and will be skipped.
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <DialogClose asChild>
                <Button variant="outline" size="sm">Cancel</Button>
              </DialogClose>
              <Button size="sm" disabled={reachable.length === 0} onClick={() => setStep('send')} className="gap-1.5">
                <Send size={14} />
                Prepare {reachable.length} message{reachable.length !== 1 ? 's' : ''} →
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="space-y-3 py-1">
              <p className="text-xs text-muted-foreground">
                Click each button below to open WhatsApp for that member. Each link opens a pre-filled message.
              </p>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {reachable.map(m => {
                  const href = buildWhatsAppHref(m.phone!, getMsg(m));
                  return (
                    <a
                      key={m.id}
                      href={href!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-border bg-card hover:bg-muted/40 transition-colors group"
                    >
                      <span className="text-sm font-medium text-foreground truncate">{m.fullName}</span>
                      <span className="flex items-center gap-1.5 text-xs text-green-700 shrink-0 group-hover:underline">
                        <WaIcon />
                        {m.phone}
                      </span>
                    </a>
                  );
                })}
              </div>
              {unreachable.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Skipped (no phone): {unreachable.map(m => m.fullName).join(', ')}
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-2">
              <Button variant="outline" size="sm" onClick={() => setStep('compose')}>← Back</Button>
              <Button variant="outline" size="sm" onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Section Table with Server-Side Pagination ────────────────────────────────
function SectionTable({
  title, badgeClass, statusFilter, excludeStatus, onEdit, onDelete, defaultStatus, columns, refreshKey,
}: {
  title: string;
  badgeClass: string;
  statusFilter: 'Approved' | 'All' | 'Pending' | 'Rejected' | 'Verifying';
  excludeStatus?: string;
  onEdit: (m: Member) => void;
  onDelete: (id: string) => void;
  defaultStatus: string;
  columns?: string[];
  refreshKey?: number;
}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [range, setRange] = useState<'week' | 'month' | 'all'>('week');

  const fetchData = useCallback(async (p: number, ps: number, q: string, r: 'week' | 'month' | 'all' = range) => {
    setLoading(true);
    try {
      const res = await adminGetMembers({ page: p, pageSize: ps, status: statusFilter, excludeStatus: excludeStatus || undefined, search: q || undefined, range: r });
      setMembers(res.members);
      setPage(res.page);
      setPageSize(res.pageSize);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setLoaded(true);
    } catch { toast.error('Failed to load members'); }
    finally { setLoading(false); }
  }, [statusFilter, excludeStatus, range]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q);
  }, 400);

  useEffect(() => { fetchData(1, pageSize, ''); }, [refreshKey]);

  const rows = members.map(m => ({ ...m }) as Record<string, unknown>);
  const selectedMembers = members.filter(m => selectedIds.includes(m.id));
  const handleSelectionChange = useCallback((ids: string[]) => setSelectedIds(ids), []);

  if (!loaded && !loading) return null;

  return (
    <section className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${badgeClass}`}>{total} members</span>
          <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40">
            {([['week', 'Past week'], ['month', 'Past month'], ['all', 'All time']] as const).map(([v, label]) => (
              <button key={v} type="button" disabled={loading}
                onClick={() => { if (v === range) return; setRange(v); setPage(1); fetchData(1, pageSize, search, v); }}
                className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${range === v ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Broadcast bar — visible when rows are selected */}
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-green-200 bg-green-50 text-green-800">
            <span className="text-xs font-medium">{selectedIds.length} selected</span>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs gap-1.5 text-green-800 hover:bg-green-100 hover:text-green-900 px-2"
              onClick={() => setBroadcastOpen(true)}
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-[#25D366]" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              Broadcast to {selectedIds.length}
            </Button>
            <button
              onClick={() => setSelectedIds([])}
              className="text-green-700 hover:text-green-900 transition-colors"
              title="Clear selection"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      <AdminTable
        rows={rows}
        columns={columns ?? MEMBER_COLUMNS}
        labels={MEMBER_LABELS}
        onEdit={row => {
          const m = members.find(x => x.id === row.id);
          if (m) onEdit(m);
        }}
        onDelete={onDelete}
        extraActions={row => <WhatsAppBtn row={row} />}
        selectable
        selectedIds={selectedIds}
        onSelectionChange={handleSelectionChange}
        searchPlaceholder="Search by name, email, phone…"
        serverPagination={{
          page, totalPages, total, pageSize, search: searchInput, loading,
          onPageChange: p => { setPage(p); fetchData(p, pageSize, search); },
          onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(1, ps, search); },
          onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
        }}
      />

      <BroadcastDialog
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        members={selectedMembers}
        defaultStatus={defaultStatus}
      />
    </section>
  );
}

// ── Main Panel ────────────────────────────────────────────────────────────────
export default function MembersAdminPanel() {
  const [viewing, setViewing] = useState<Member | null>(null);
  const [staleRunning, setStaleRunning] = useState(false);
  const [staleResult, setStaleResult] = useState<AdminRunStaleCheckOutputType | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [allMembers, setAllMembers] = useState<Member[]>([]);
  const [exporting, setExporting] = useState(false);

  const refresh = () => setRefreshKey(k => k + 1);

  const updateStatus = async (id: string, status: 'Pending' | 'Approved' | 'Rejected') => {
    try {
      await adminUpdateMemberStatus({ id, status });
      toast.success(`Member ${status.toLowerCase()}`);
      refresh();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const deleteMember = async (id: string) => {
    try {
      await adminDeleteMember({ id });
      if (viewing?.id === id) setViewing(null);
      toast.success('Member deleted');
      refresh();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const runStaleCheck = async () => {
    setStaleRunning(true);
    setStaleResult(null);
    try {
      const result = await adminRunStaleCheck({});
      setStaleResult(result);
      if (result.membersDeleted > 0 || result.remindersMarked > 0) {
        refresh();
        toast.success(`Stale check done: ${result.remindersMarked} reminded, ${result.membersDeleted} removed`);
      } else {
        toast.success('Stale check complete — nothing to action right now');
      }
    } catch {
      toast.error('Stale check failed');
    } finally {
      setStaleRunning(false);
    }
  };

  const exportToExcel = async () => {
    setExporting(true);
    try {
      // Fetch all members for export
      let all: Member[] = [];
      let page = 1;
      let hasMore = true;
      while (hasMore) {
        const res = await adminGetMembers({ page, pageSize: 200 });
        all = [...all, ...res.members];
        hasMore = page < res.totalPages;
        page++;
      }
      if (all.length === 0) { toast.error('No members to export.'); return; }
      const headers = ['Full Name', 'Status', 'Phone', 'Email', 'Date of Birth', 'Hometown', 'Neighborhood', 'Profession', 'About Me', 'Interests', 'Registered At'];
      const escape = (val?: string) => {
        if (!val) return '';
        const str = String(val).replace(/"/g, '""');
        return (str.includes(',') || str.includes('\n') || str.includes('"')) ? ('"' + str + '"') : str;
      };
      const rows = all.map(m => [
        escape(m.fullName), escape(m.status), escape(m.phone), escape(m.email),
        escape(m.dateOfBirth ? format(new Date(m.dateOfBirth), 'yyyy-MM-dd') : undefined),
        escape(m.hometown), escape(m.neighborhoodInBengaluru), escape(m.profession),
        escape(m.aboutMe), escape(m.interests?.join('; ')),
        escape(m.registeredAt ? format(new Date(m.registeredAt), 'yyyy-MM-dd HH:mm') : undefined),
      ].join(','));
      const csv = [headers.join(','), ...rows].join('\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `BBB_Members_${format(new Date(), 'yyyy-MM-dd')}.csv`; a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${all.length} members`);
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Toolbar */}
      <div className="flex items-center justify-end flex-wrap gap-3">
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportToExcel} disabled={exporting}>
            <Download size={14} className="mr-1" />{exporting ? 'Exporting…' : 'Export'}
          </Button>
          <Button variant="outline" size="sm" onClick={refresh}>
            <RefreshCw size={14} className="mr-1" />Refresh
          </Button>
        </div>
      </div>

      {/* Grid 1 — Approved Members */}
      <SectionTable
        title="Approved Members"
        badgeClass="bg-emerald-100 text-emerald-800 border-emerald-200"
        statusFilter="Approved"
        onEdit={setViewing}
        onDelete={deleteMember}
        defaultStatus="Approved"
        columns={APPROVED_MEMBER_COLUMNS}
        refreshKey={refreshKey}
      />

      {/* Grid 2 — Pending Review (all non-approved) */}
      <SectionTable
        title="Pending Review"
        badgeClass="bg-yellow-100 text-yellow-800 border-yellow-200"
        statusFilter="All"
        excludeStatus="Approved"
        onEdit={setViewing}
        onDelete={deleteMember}
        defaultStatus="Verifying"
        refreshKey={refreshKey}
      />

      {/* ── Stale Registration Maintenance ─────────────────────────────── */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border bg-muted/30 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <ShieldAlert size={16} className="text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Registration Maintenance</h3>
              <p className="text-xs text-muted-foreground">Remind at 30 days · Remove if incomplete at 32 days</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Stale counts shown after running stale check */}
          </div>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Timeline guide */}
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
              <div className="w-2 h-2 rounded-full bg-amber-400"></div>
              <span>Day 30</span>
            </div>
            <span>→ Reminder sent &amp; <code className="bg-muted px-1 rounded">reminderSentAt</code> stamped</span>
            <span className="mx-2 text-border">|</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="w-2 h-2 rounded-full bg-destructive"></div>
              <span>Day 32</span>
            </div>
            <span>→ Member &amp; User records deleted</span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              size="sm"
              onClick={runStaleCheck}
              disabled={staleRunning}
              className="gap-2"
            >
              <PlayCircle size={14} className={staleRunning ? 'animate-spin' : ''} />
              {staleRunning ? 'Running…' : 'Run Stale Check Now'}
            </Button>
            <p className="text-xs text-muted-foreground">
              Safely re-run anytime — already-reminded members won't be double-counted.
            </p>
          </div>

          {/* Results */}
          {staleResult && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-border bg-background p-3 text-center">
                  <p className="text-2xl font-bold text-amber-600">{staleResult.remindersMarked}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center justify-center gap-1"><BellRing size={11} /> Reminders Marked</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3 text-center">
                  <p className="text-2xl font-bold text-destructive">{staleResult.membersDeleted}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center justify-center gap-1"><Trash2 size={11} /> Members Deleted</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3 text-center">
                  <p className="text-2xl font-bold text-destructive">{staleResult.usersDeleted}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 flex items-center justify-center gap-1"><Trash2 size={11} /> Users Deleted</p>
                </div>
              </div>

              {staleResult.reminderMembers.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-1.5">
                  <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5"><BellRing size={12} /> Reminder Marked For:</p>
                  {staleResult.reminderMembers.map((m, i) => (
                    <div key={i} className="flex items-center justify-between text-xs text-amber-800">
                      <span className="font-medium">{m.name}</span>
                      <span className="opacity-70">{m.email} · {m.daysSince} days</span>
                    </div>
                  ))}
                  <p className="text-xs text-amber-700 pt-1 border-t border-amber-200">
                    ⚠️ Connect an Email integration to auto-send reminder emails. See the commented code in <code className="bg-amber-100 px-1 rounded">adminRunStaleCheck.ts</code>.
                  </p>
                </div>
              )}

              {staleResult.deletedMembers.length > 0 && (
                <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 space-y-1.5">
                  <p className="text-xs font-semibold text-destructive flex items-center gap-1.5"><Trash2 size={12} /> Permanently Removed:</p>
                  {staleResult.deletedMembers.map((m, i) => (
                    <div key={i} className="flex items-center justify-between text-xs text-destructive/80">
                      <span className="font-medium">{m.name}</span>
                      <span className="opacity-70">{m.email}</span>
                    </div>
                  ))}
                </div>
              )}

              {staleResult.remindersMarked === 0 && staleResult.membersDeleted === 0 && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 rounded-lg px-4 py-3">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                  All Verifying members are within their grace period. No action needed.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Detail / Edit Modal */}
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
                  <span className={`text-xs px-2 py-0.5 rounded-full border font-medium inline-flex items-center gap-1 ${cfg.color}`}>
                    <Icon size={11} />{viewing.status}
                  </span>
                );
              })()}
              <DetailRow label="Phone"        value={viewing.phone} />
              <DetailRow label="Email"        value={viewing.email} />
              <DetailRow label="Date of Birth" value={viewing.dateOfBirth ? format(new Date(viewing.dateOfBirth), 'MMMM d, yyyy') : undefined} />
              <DetailRow label="Hometown"     value={viewing.hometown} />
              <DetailRow label="Place in Bengaluru" value={viewing.neighborhoodInBengaluru} />
              <DetailRow label="Profession"   value={viewing.profession} />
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
              {viewing.joinedAs && (
                <div className="flex gap-2 items-center">
                  <span className="text-muted-foreground w-28 shrink-0">Joined As</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                    {viewing.joinedAs}
                  </span>
                </div>
              )}

              <AdminGenderEditor key={viewing.id} memberId={viewing.id} gender={viewing.gender ?? ''}
                onSaved={g => setViewing(v => v ? { ...v, gender: g } : v)} />

              {/* WhatsApp */}
              {buildWhatsAppHref(viewing.phone ?? '', defaultMsg(viewing.fullName ?? '', viewing.status ?? '')) && (
                <a
                  href={buildWhatsAppHref(viewing.phone!, defaultMsg(viewing.fullName ?? '', viewing.status ?? ''))!}
                  target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border bg-green-50 border-green-200 text-green-800 hover:bg-green-100 transition-colors"
                >
                  <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-[#25D366]" xmlns="http://www.w3.org/2000/svg">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Send WhatsApp
                </a>
              )}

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
                    <AlertDialogAction className="bg-destructive text-destructive-foreground"
                      onClick={() => { deleteMember(viewing.id); setViewing(null); }}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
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
