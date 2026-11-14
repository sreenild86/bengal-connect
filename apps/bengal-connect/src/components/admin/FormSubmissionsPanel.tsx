import { useEffect, useState, useCallback } from 'react';
import { adminUpdateSubmissionResponse, adminGetFormSubmissions, adminUpdateSubmissionStatus, adminDeleteSubmission, adminSendFeedback } from 'zitejs/api';
import type { AdminGetFormSubmissionsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Textarea } from '@project/components/ui/textarea';
import { Input } from '@project/components/ui/input';
import { ClipboardList, Eye, CheckCircle2, Clock, RefreshCw, Search, ImageIcon, ExternalLink, MessageSquare, Send } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import AdminTable from '@/components/admin/AdminTable';
import { useDebouncedCallback } from 'use-debounce';

type Submission = AdminGetFormSubmissionsOutputType['submissions'][0];
type FormOption = AdminGetFormSubmissionsOutputType['forms'][0];

function parseResponses(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

function isSingleImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url.pathname) ||
      url.hostname.includes('zite.com') || url.hostname.includes('zite.so') ||
      url.hostname.includes('uploads.');
  } catch { return false; }
}

function parseImageUrls(value: string): string[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as string[];
  } catch {}
  if (isSingleImageUrl(value)) return [value];
  return null;
}

function ResponseValue({ value }: { value: string }) {
  if (!value) return <span className="italic text-muted-foreground">—</span>;

  const imageUrls = parseImageUrls(value);

  if (imageUrls) {
    return (
      <div className="space-y-2 mt-1">
        <div className={`grid gap-2 ${imageUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {imageUrls.map((url, idx) => (
            <div key={idx} className="relative group">
              <img
                src={url}
                alt={`Screenshot ${idx + 1}`}
                className="w-full rounded-lg border border-border shadow-sm object-contain max-h-56 bg-muted/30"
                onError={e => { (e.currentTarget as HTMLImageElement).parentElement!.style.display = 'none'; }}
              />
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-background/80 backdrop-blur-sm border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary hover:text-primary-foreground hover:border-primary"
                title="Open full size"
              >
                <ExternalLink size={11} />
              </a>
              {imageUrls.length > 1 && (
                <span className="absolute bottom-1.5 left-1.5 text-xs bg-background/80 backdrop-blur-sm border border-border px-1.5 py-0.5 rounded-full text-muted-foreground">
                  {idx + 1}/{imageUrls.length}
                </span>
              )}
            </div>
          ))}
        </div>
        {imageUrls.length > 1 && (
          <p className="text-xs text-muted-foreground">{imageUrls.length} images uploaded</p>
        )}
      </div>
    );
  }

  return (
    <p className="text-sm text-foreground whitespace-pre-wrap break-words">{value}</p>
  );
}

const COLUMNS = ['submittedByName', 'status', 'submittedAt', 'submittedByEmail', 'formName'];
const LABELS: Record<string, string> = {
  submittedByName: 'Member Name',
  status: 'Status',
  submittedAt: 'Submitted At',
  formName: 'Form',
  submittedByEmail: 'Email',
};

function SubmissionDetailDialog({ submission, open, onClose, onMarkReviewed, onNoteSent }: {
  submission: Submission | null;
  open: boolean;
  onClose: () => void;
  onMarkReviewed: (id: string) => void;
  onNoteSent: (id: string, note: string) => void;
}) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [rawResponses, setRawResponses] = useState<string | undefined>(undefined);
  const [editKey, setEditKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (submission) { setNote(submission.adminNote ?? ''); setRawResponses(submission.responses ?? undefined); setEditKey(null); }
  }, [submission]);

  if (!submission) return null;
  const responses = parseResponses(rawResponses);

  const saveEdit = async () => {
    if (!editKey) return;
    setSavingEdit(true);
    try {
      const res = await adminUpdateSubmissionResponse({ id: submission.id, key: editKey, value: editValue.trim() });
      setRawResponses(res.responses);
      submission.responses = res.responses;
      setEditKey(null);
      toast.success('Answer updated');
    } catch { toast.error('Failed to update answer'); }
    finally { setSavingEdit(false); }
  };
  const entries = Object.entries(responses);

  const handleSendNote = async () => {
    if (!note.trim()) { toast.error('Please write a note before sending.'); return; }
    setSending(true);
    try {
      await adminSendFeedback({ id: submission.id, note: note.trim() });
      onNoteSent(submission.id, note.trim());
      toast.success('Note sent to member!');
    } catch { toast.error('Failed to send note'); }
    finally { setSending(false); }
  };

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList size={18} />
            {submission.formName}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground border-b border-border pb-3">
          {submission.submittedByName && (
            <span>👤 <span className="font-medium text-foreground">{submission.submittedByName}</span></span>
          )}
          {submission.submittedByEmail && <span>📧 {submission.submittedByEmail}</span>}
          {submission.submittedAt && (
            <span>🕐 {format(new Date(submission.submittedAt), 'dd MMM yyyy, h:mm a')}</span>
          )}
          <span>
            {submission.status === 'Reviewed'
              ? <span className="inline-flex items-center gap-1 text-green-600 font-medium"><CheckCircle2 size={13} />Reviewed</span>
              : <span className="inline-flex items-center gap-1 text-amber-600 font-medium"><Clock size={13} />New</span>}
          </span>
        </div>

        {/* Responses */}
        <div className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No response data recorded.</p>
          ) : entries.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border bg-muted/30 px-4 py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 flex items-center gap-1.5">
                {parseImageUrls(value) && <ImageIcon size={11} />}
                {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
              </p>
              {editKey === key ? (
                <div className="flex gap-2 mt-1">
                  <input value={editValue} onChange={e => setEditValue(e.target.value)} autoFocus
                    className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
                  <Button size="sm" className="h-8" onClick={saveEdit} disabled={savingEdit}>{savingEdit ? 'Saving…' : 'Save'}</Button>
                  <Button size="sm" variant="ghost" className="h-8" onClick={() => setEditKey(null)}>Cancel</Button>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0"><ResponseValue value={value} /></div>
                  {!parseImageUrls(value) && (
                    <button type="button" className="text-xs text-primary hover:underline shrink-0" onClick={() => { setEditKey(key); setEditValue(String(value ?? '')); }}>Edit</button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Admin Note Section */}
        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare size={16} className="text-primary" />
            <p className="text-sm font-semibold text-foreground">
              {submission.adminNote ? 'Edit Note to Member' : 'Send a Note to Member'}
            </p>
            {submission.adminNote && (
              <span className="text-xs bg-green-100 text-green-700 border border-green-200 px-2 py-0.5 rounded-full">Note sent</span>
            )}
          </div>
          <Textarea
            placeholder="Write a thank you note or any feedback for the member…"
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
            className="text-sm resize-none"
          />
          <Button
            size="sm"
            className="w-full gap-2"
            onClick={handleSendNote}
            disabled={sending || !note.trim()}
          >
            <Send size={14} />
            {sending ? 'Sending…' : submission.adminNote ? 'Update Note' : 'Send Note'}
          </Button>
        </div>

        <div className="flex gap-2 pt-2 border-t border-border">
          {submission.status !== 'Reviewed' && (
            <Button size="sm" className="flex-1" onClick={() => { onMarkReviewed(submission.id); onClose(); }}>
              <CheckCircle2 size={14} className="mr-1.5" />Mark as Reviewed
            </Button>
          )}
          <Button size="sm" variant="outline" className="flex-1" onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function FormSubmissionsPanel() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterForm, setFilterForm] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'New' | 'Reviewed'>('all');
  const [selected, setSelected] = useState<Submission | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const res = await adminGetFormSubmissions({
        status: filterStatus,
        formId: filterForm !== 'all' ? filterForm : undefined,
        page: p,
        pageSize: ps,
        search: q || undefined,
      });
      setSubmissions(res.submissions);
      setForms(res.forms);
      setPage(res.page);
      setPageSize(res.pageSize);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch { toast.error('Failed to load submissions'); }
    finally { setLoading(false); }
  }, [filterStatus, filterForm]);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q);
  }, 400);

  useEffect(() => {
    setPage(1); setSearch(''); setSearchInput('');
    fetchData(1, pageSize, '');
  }, [filterStatus, filterForm]);

  const refresh = () => fetchData(page, pageSize, search);

  const handleMarkReviewed = async (id: string) => {
    try {
      await adminUpdateSubmissionStatus({ id, status: 'Reviewed' });
      toast.success('Marked as reviewed');
      refresh();
    } catch { toast.error('Failed to update status'); }
  };

  const handleMarkNew = async (id: string) => {
    try {
      await adminUpdateSubmissionStatus({ id, status: 'New' });
      toast.success('Marked as new');
      refresh();
    } catch { toast.error('Failed to update status'); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteSubmission({ id });
      toast.success('Submission deleted');
      refresh();
    } catch { toast.error('Failed to delete'); }
  };

  const handleNoteSent = (id: string, note: string) => {
    refresh();
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, adminNote: note, status: 'Reviewed' } : prev);
  };

  const newCount = submissions.filter(s => s.status === 'New').length;

  const rows = submissions.map(s => ({
    ...s,
    submittedByName: s.submittedByName ?? '—',
    submittedByEmail: s.submittedByEmail ?? '—',
    submittedAt: s.submittedAt ? format(new Date(s.submittedAt), 'dd MMM yyyy, h:mm a') : '—',
  })) as Record<string, unknown>[];

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: 'Total', value: total, icon: '📋' },
          { label: 'New', value: newCount, icon: '🔔', highlight: newCount > 0 },
          { label: 'Reviewed', value: total - newCount, icon: '✅' },
        ].map(stat => (
          <div key={stat.label}
            className={`rounded-xl border px-4 py-3 flex items-center gap-3 ${stat.highlight ? 'border-amber-300 bg-amber-50' : 'border-border bg-card'}`}>
            <span className="text-xl">{stat.icon}</span>
            <div>
              <p className={`text-xl font-bold leading-none ${stat.highlight ? 'text-amber-700' : ''}`}>{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={filterForm} onValueChange={setFilterForm}>
          <SelectTrigger className="h-9 text-sm w-48">
            <SelectValue placeholder="All forms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Forms</SelectItem>
            {forms.map(f => <SelectItem key={f.id} value={f.id}>{f.formName}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={v => setFilterStatus(v as 'all' | 'New' | 'Reviewed')}>
          <SelectTrigger className="h-9 text-sm w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="New">New</SelectItem>
            <SelectItem value="Reviewed">Reviewed</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" className="h-9" onClick={refresh}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {/* Table */}
      {!submissions.length && loading ? (
        <div className="space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : (
        <AdminTable
          rows={rows}
          columns={COLUMNS}
          labels={LABELS}
          onDelete={handleDelete}
          searchPlaceholder="Search by name, email, form…"
          extraActions={row => {
            const sub = submissions.find(s => s.id === row.id);
            if (!sub) return null;
            return (
              <>
                {sub.adminNote && (
                  <span title="Has admin note" className="text-primary">
                    <MessageSquare size={13} />
                  </span>
                )}
                <Button variant="ghost" size="icon" className="h-7 w-7" title="View details"
                  onClick={() => setSelected(sub)}>
                  <Eye size={13} />
                </Button>
                {sub.status === 'New' ? (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600" title="Mark reviewed"
                    onClick={() => handleMarkReviewed(sub.id)}>
                    <CheckCircle2 size={13} />
                  </Button>
                ) : (
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-amber-600" title="Mark as new"
                    onClick={() => handleMarkNew(sub.id)}>
                    <Clock size={13} />
                  </Button>
                )}
              </>
            );
          }}
          serverPagination={{
            page, totalPages, total, pageSize, search: searchInput, loading,
            onPageChange: p => { setPage(p); fetchData(p, pageSize, search); },
            onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(1, ps, search); },
            onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
          }}
        />
      )}

      <SubmissionDetailDialog
        submission={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
        onMarkReviewed={handleMarkReviewed}
        onNoteSent={handleNoteSent}
      />
    </div>
  );
}
