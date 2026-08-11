import { useEffect, useState, useCallback, useMemo, Fragment } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { useNavigate } from 'react-router-dom';
import { getMySubmissions, GetMySubmissionsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import {
  useReactTable, getCoreRowModel, getSortedRowModel,
  flexRender, type ColumnDef, type SortingState,
} from '@tanstack/react-table';
import {
  ClipboardList, CheckCircle2, Clock, Eye, RefreshCw,
  ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight,
  FileText, Pencil, ImageIcon, ExternalLink, MessageSquare,
} from 'lucide-react';
import { format } from 'date-fns';
import { useDebouncedCallback } from 'use-debounce';

type Submission = GetMySubmissionsOutputType['submissions'][0];

function parseResponses(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

function parseImageUrls(value: string): string[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as string[];
  } catch {}
  try {
    const url = new URL(value);
    if (/\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url.pathname) ||
        url.hostname.includes('zite.com') || url.hostname.includes('zite.so') ||
        url.hostname.includes('uploads.')) {
      return [value];
    }
  } catch {}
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
                onClick={e => e.stopPropagation()}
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

  return <p className="text-sm text-foreground whitespace-pre-wrap break-words">{value}</p>;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isRecentNote(noteUpdatedAt?: string): boolean {
  if (!noteUpdatedAt) return false;
  return Date.now() - new Date(noteUpdatedAt).getTime() < SEVEN_DAYS_MS;
}

function StatusBadge({ status }: { status: string }) {
  const isReviewed = status === 'Reviewed';
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium border inline-flex items-center gap-1
      ${isReviewed ? 'bg-green-100 text-green-700 border-green-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
      {isReviewed ? <CheckCircle2 size={10} /> : <Clock size={10} />}
      {isReviewed ? 'Reviewed' : 'Pending'}
    </span>
  );
}

function SubmissionDetailDialog({ submission, open, onClose, onEdit }: {
  submission: Submission | null;
  open: boolean;
  onClose: () => void;
  onEdit: (s: Submission) => void;
}) {
  if (!submission) return null;
  const responses = parseResponses(submission.responses);
  const entries = Object.entries(responses);
  const isReviewed = submission.status === 'Reviewed';
  const canEdit = !isReviewed && !!submission.formId;

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText size={18} />
            {submission.formName}
          </DialogTitle>
        </DialogHeader>

        {/* Status banner */}
        <div className={`rounded-lg px-4 py-3 flex items-center gap-3 ${isReviewed ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
          {isReviewed
            ? <CheckCircle2 className="text-green-600 shrink-0" size={20} />
            : <Clock className="text-amber-600 shrink-0" size={20} />}
          <div className="flex-1 min-w-0">
            <p className={`font-semibold text-sm ${isReviewed ? 'text-green-700' : 'text-amber-700'}`}>
              {isReviewed ? 'Reviewed by Admin' : 'Pending Review'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isReviewed && submission.reviewedAt
                ? `Reviewed on ${format(new Date(submission.reviewedAt), 'dd MMM yyyy, h:mm a')}`
                : 'Your submission is being reviewed by our team.'}
            </p>
          </div>
          {canEdit && (
            <Button
              size="sm"
              variant="outline"
              className="shrink-0 gap-1.5 border-amber-300 text-amber-700 hover:bg-amber-100"
              onClick={() => { onClose(); onEdit(submission); }}
            >
              <Pencil size={13} /> Edit
            </Button>
          )}
        </div>

        <p className="text-xs text-muted-foreground">
          Submitted: {submission.submittedAt ? format(new Date(submission.submittedAt), 'dd MMM yyyy, h:mm a') : 'Unknown'}
        </p>

        {/* Response fields */}
        <div className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No response data available.</p>
          ) : entries.map(([key, value]) => {
            const isImage = !!parseImageUrls(value);
            return (
              <div key={key} className="rounded-lg border border-border bg-muted/30 px-4 py-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 flex items-center gap-1.5">
                  {isImage && <ImageIcon size={11} />}
                  {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
                </p>
                <ResponseValue value={value} />
              </div>
            );
          })}
        </div>

        {/* Admin Note / Feedback */}
        {submission.adminNote && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-4 space-y-2">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-primary shrink-0" />
              <p className="text-sm font-semibold text-primary">Message from Admin</p>
              {isRecentNote(submission.noteUpdatedAt) && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-destructive/10 text-destructive border border-destructive/20 font-medium">New</span>
              )}
            </div>
            <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed pl-6">
              {submission.adminNote}
            </p>
          </div>
        )}

        <Button variant="outline" onClick={onClose} className="w-full">Close</Button>
      </DialogContent>
    </Dialog>
  );
}

const PAGE_SIZE_OPTIONS = ['10', '25', '50'];

export default function MySubmissionsPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Submission | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [reviewedCount, setReviewedCount] = useState(0);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const fetchData = useCallback(async (p: number, ps: number, q: string) => {
    setLoading(true);
    try {
      const res = await getMySubmissions({ page: p, pageSize: ps, search: q || undefined });
      setSubmissions(res.submissions);
      setPage(res.page);
      setPageSize(res.pageSize);
      setTotal(res.total);
      setTotalPages(res.totalPages);
      setReviewedCount(res.reviewedCount);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q);
  }, 400);

  useEffect(() => { if (user) fetchData(1, pageSize, ''); }, [user]);

  const refresh = () => fetchData(page, pageSize, search);

  const handleEdit = (submission: Submission) => {
    if (!submission.formId) return;
    const responses = parseResponses(submission.responses);
    sessionStorage.setItem(`submission_edit_${submission.id}`, JSON.stringify(responses));
    navigate(`/forms/${submission.formId}?submissionId=${submission.id}`);
  };

  const columns = useMemo<ColumnDef<Submission>[]>(() => [
    {
      accessorKey: 'formName',
      header: ({ column }) => (
        <button className="flex items-center gap-1 hover:text-foreground transition-colors"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Form {column.getIsSorted() === 'asc' ? <ChevronUp size={12} /> : column.getIsSorted() === 'desc' ? <ChevronDown size={12} /> : <ChevronsUpDown size={12} className="opacity-40" />}
        </button>
      ),
      cell: ({ getValue }) => <span className="font-medium text-sm truncate max-w-[160px] block">{String(getValue())}</span>,
    },
    {
      id: 'summary',
      header: 'Summary',
      accessorFn: (row) => {
        const entries = Object.entries(parseResponses(row.responses));
        const textEntry = entries.find(([, v]) => !parseImageUrls(v));
        return textEntry ? textEntry[1] : '';
      },
      cell: ({ getValue }) => {
        const v = String(getValue() ?? '');
        if (!v) return <span className="text-sm text-muted-foreground italic">—</span>;
        const words = v.trim().split(/\s+/);
        const preview = words.slice(0, 4).join(' ') + (words.length > 4 ? '…' : '');
        return <span className="text-sm text-foreground" title={v}>{preview}</span>;
      },
    },
    {
      accessorKey: 'status',
      header: ({ column }) => (
        <button className="flex items-center gap-1 hover:text-foreground transition-colors"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Status {column.getIsSorted() === 'asc' ? <ChevronUp size={12} /> : column.getIsSorted() === 'desc' ? <ChevronDown size={12} /> : <ChevronsUpDown size={12} className="opacity-40" />}
        </button>
      ),
      cell: ({ row, getValue }) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusBadge status={String(getValue())} />
          {row.original.adminNote && (
            <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
              <MessageSquare size={10} />Note
            </span>
          )}
          {isRecentNote(row.original.noteUpdatedAt) && (
            <span className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full bg-destructive/10 text-destructive border border-destructive/20 font-medium animate-pulse">
              New!
            </span>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'submittedAt',
      header: ({ column }) => (
        <button className="flex items-center gap-1 hover:text-foreground transition-colors"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Submitted {column.getIsSorted() === 'asc' ? <ChevronUp size={12} /> : column.getIsSorted() === 'desc' ? <ChevronDown size={12} /> : <ChevronsUpDown size={12} className="opacity-40" />}
        </button>
      ),
      cell: ({ getValue }) => {
        const v = getValue() as string | undefined;
        return <span className="text-sm text-muted-foreground">{v ? format(new Date(v), 'dd MMM yyyy, h:mm a') : '—'}</span>;
      },
    },
    {
      id: 'actions',
      enableSorting: false,
      header: () => null,
      cell: ({ row }) => {
        const sub = row.original;
        const canEdit = sub.status !== 'Reviewed' && !!sub.formId;
        return (
          <div className="flex justify-end items-center gap-1">
            {canEdit && (
              <Button
                variant="ghost" size="icon" className="h-7 w-7 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                title="Edit submission"
                onClick={e => { e.stopPropagation(); handleEdit(sub); }}
              >
                <Pencil size={13} />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-7 w-7" title="View details"
              onClick={e => { e.stopPropagation(); setSelected(sub); }}>
              <Eye size={13} />
            </Button>
          </div>
        );
      },
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [submissions]);

  const table = useReactTable({
    data: submissions,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    manualFiltering: true,
  });

  if (isLoading || !user) return null;

  const newCount = submissions.filter(s => s.status === 'New').length;
  const newNoteCount = submissions.filter(s => isRecentNote(s.noteUpdatedAt)).length;
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList size={24} className="text-primary" />
            My Form Submissions
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Track and manage your submitted forms</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin mr-1.5' : 'mr-1.5'} />Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Total Submitted', value: total, icon: '📋', color: '' },
          { label: 'Pending Review', value: total - reviewedCount, icon: '⏳', color: total - reviewedCount > 0 ? 'border-amber-200 bg-amber-50/60' : '' },
          { label: 'Reviewed', value: reviewedCount, icon: '✅', color: reviewedCount > 0 ? 'border-green-200 bg-green-50/60' : '' },
        ].map(stat => (
          <div key={stat.label}
            className={`rounded-xl border px-3 py-4 flex flex-col items-center text-center gap-1 ${stat.color || 'border-border bg-card'}`}>
            <span className="text-2xl">{stat.icon}</span>
            <p className={`text-2xl font-bold leading-none ${stat.color.includes('amber') ? 'text-amber-700' : stat.color.includes('green') ? 'text-green-700' : ''}`}>
              {stat.value}
            </p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Info banners */}
      {newCount > 0 && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-3">
          <Pencil className="text-amber-600 shrink-0" size={16} />
          <p className="text-sm text-amber-700">
            <span className="font-semibold">{newCount} pending submission{newCount > 1 ? 's' : ''}</span> can still be edited before review. Click <Pencil size={11} className="inline" /> to make changes.
          </p>
        </div>
      )}
      {reviewedCount > 0 && (
        <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
          <CheckCircle2 className="text-green-600 shrink-0" size={16} />
          <p className="text-sm text-green-700">
            <span className="font-semibold">{reviewedCount} submission{reviewedCount > 1 ? 's have' : ' has'} been reviewed</span> by the admin team. Click a row to view any notes left for you.
          </p>
        </div>
      )}
      {newNoteCount > 0 && (
        <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 flex items-center gap-3">
          <MessageSquare className="text-primary shrink-0" size={16} />
          <p className="text-sm text-foreground">
            <span className="font-semibold text-primary">{newNoteCount} new note{newNoteCount > 1 ? 's' : ''} from admin</span> on your submission{newNoteCount > 1 ? 's' : ''}. Click the row to read the message.
          </p>
        </div>
      )}

      {!submissions.length && loading ? (
        <div className="space-y-2">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : total === 0 && !search ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-xl">
          <ClipboardList size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No submissions yet</p>
          <p className="text-sm mt-1">Your form submissions will appear here once you submit a form.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate('/')}>Go to Home</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <Input
              placeholder="Search submissions…"
              value={searchInput}
              onChange={e => { setSearchInput(e.target.value); debouncedSearch(e.target.value); }}
              className="h-8 w-full sm:w-64 text-sm"
            />
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="hidden sm:inline">Rows:</span>
              <Select value={String(pageSize)} onValueChange={v => { const ps = Number(v); setPageSize(ps); setPage(1); fetchData(1, ps, search); }}>
                <SelectTrigger className="h-8 w-16 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className={`rounded-xl border border-border overflow-hidden bg-card ${loading ? 'opacity-60 pointer-events-none' : ''}`}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60">
                  {table.getHeaderGroups().map(hg => (
                    <tr key={hg.id}>
                      {hg.headers.map(h => (
                        <th key={h.id}
                          className={`px-4 py-3 font-semibold text-foreground text-xs uppercase tracking-wide ${h.id === 'actions' ? 'text-right w-24' : 'text-left'}`}>
                          {flexRender(h.column.columnDef.header, h.getContext())}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-10 text-muted-foreground">No results match your search.</td>
                    </tr>
                  ) : table.getRowModel().rows.map((row, i) => (
                    <Fragment key={row.id}>
                      <tr
                        className={`border-t border-border transition-colors cursor-pointer ${i % 2 !== 0 ? 'bg-muted/20' : 'bg-card'} hover:bg-muted/30`}
                        onClick={() => setSelected(row.original)}
                      >
                        {row.getVisibleCells().map(cell => (
                          <td key={cell.id} className={`px-4 py-3 ${cell.column.id === 'actions' ? 'text-right' : ''}`}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Server-side pagination */}
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {total === 0 ? 'No results' : `Showing ${start}–${end} of ${total}`}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="h-7 w-7"
                onClick={() => { setPage(1); fetchData(1, pageSize, search); }} disabled={page <= 1}>
                <ChevronLeft size={11} className="mr-[-4px]" /><ChevronLeft size={11} />
              </Button>
              <Button variant="outline" size="icon" className="h-7 w-7"
                onClick={() => { setPage(page - 1); fetchData(page - 1, pageSize, search); }} disabled={page <= 1}>
                <ChevronLeft size={13} />
              </Button>
              <span className="px-2 min-w-[60px] text-center">{page} / {Math.max(1, totalPages)}</span>
              <Button variant="outline" size="icon" className="h-7 w-7"
                onClick={() => { setPage(page + 1); fetchData(page + 1, pageSize, search); }} disabled={page >= totalPages}>
                <ChevronRight size={13} />
              </Button>
              <Button variant="outline" size="icon" className="h-7 w-7"
                onClick={() => { setPage(totalPages); fetchData(totalPages, pageSize, search); }} disabled={page >= totalPages}>
                <ChevronRight size={11} className="mr-[-4px]" /><ChevronRight size={11} />
              </Button>
            </div>
          </div>
        </div>
      )}

      <SubmissionDetailDialog
        submission={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
        onEdit={handleEdit}
      />
    </div>
  );
}
