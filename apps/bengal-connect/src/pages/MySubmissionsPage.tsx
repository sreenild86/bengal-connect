import { useEffect, useMemo, useState, Fragment } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { useNavigate } from 'react-router-dom';
import { getMySubmissions, GetMySubmissionsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, getFilteredRowModel,
  getPaginationRowModel, flexRender, type ColumnDef, type SortingState,
} from '@tanstack/react-table';
import { ClipboardList, CheckCircle2, Clock, Eye, RefreshCw, ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { format } from 'date-fns';

type Submission = GetMySubmissionsOutputType['submissions'][0];

function parseResponses(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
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

function SubmissionDetailDialog({ submission, open, onClose }: {
  submission: Submission | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!submission) return null;
  const responses = parseResponses(submission.responses);
  const entries = Object.entries(responses);
  const isReviewed = submission.status === 'Reviewed';

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText size={18} />
            {submission.formName}
          </DialogTitle>
        </DialogHeader>

        <div className={`rounded-lg px-4 py-3 flex items-center gap-3 ${isReviewed ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
          {isReviewed
            ? <CheckCircle2 className="text-green-600 shrink-0" size={20} />
            : <Clock className="text-amber-600 shrink-0" size={20} />}
          <div>
            <p className={`font-semibold text-sm ${isReviewed ? 'text-green-700' : 'text-amber-700'}`}>
              {isReviewed ? 'Reviewed by Admin' : 'Pending Review'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isReviewed && submission.reviewedAt
                ? `Reviewed on ${format(new Date(submission.reviewedAt), 'dd MMM yyyy, h:mm a')}`
                : 'Your submission is being reviewed by our team.'}
            </p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Submitted: {submission.submittedAt ? format(new Date(submission.submittedAt), 'dd MMM yyyy, h:mm a') : 'Unknown'}
        </p>

        <div className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No response data available.</p>
          ) : entries.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border bg-muted/30 px-4 py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
              </p>
              <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                {value || <span className="italic text-muted-foreground">—</span>}
              </p>
            </div>
          ))}
        </div>

        <Button variant="outline" onClick={onClose} className="w-full">Close</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function MySubmissionsPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Submission | null>(null);
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getMySubmissions({});
      setSubmissions(res.submissions);
    } catch { /* silently fail */ }
    finally { setLoading(false); }
  };

  useEffect(() => { if (user) load(); }, [user]);

  const columns = useMemo<ColumnDef<Submission>[]>(() => [
    {
      accessorKey: 'formName',
      header: ({ column }) => (
        <button className="flex items-center gap-1 hover:text-foreground transition-colors"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
          Form {column.getIsSorted() === 'asc' ? <ChevronUp size={12} /> : column.getIsSorted() === 'desc' ? <ChevronDown size={12} /> : <ChevronsUpDown size={12} className="opacity-40" />}
        </button>
      ),
      cell: ({ getValue }) => <span className="font-medium text-sm truncate max-w-[160px] block whitespace-pre-line">{String(getValue())}</span>,
    },
    {
      id: 'summary',
      header: 'Summary',
      accessorFn: (row) => {
        const entries = Object.entries(parseResponses(row.responses));
        return entries.length > 0 ? entries[0][1] : '';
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
      cell: ({ getValue }) => <StatusBadge status={String(getValue())} />,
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
      accessorKey: 'reviewedAt',
      header: 'Reviewed At',
      cell: ({ getValue }) => {
        const v = getValue() as string | undefined;
        return <span className="text-sm text-muted-foreground">{v ? format(new Date(v), 'dd MMM yyyy') : '—'}</span>;
      },
    },
    {
      id: 'actions',
      enableSorting: false,
      header: () => null,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button variant="ghost" size="icon" className="h-7 w-7" title="View details"
            onClick={() => setSelected(row.original)}>
            <Eye size={13} />
          </Button>
        </div>
      ),
    },
  ], []);

  const table = useReactTable({
    data: submissions,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  if (isLoading || !user) return null;

  const newCount = submissions.filter(s => s.status === 'New').length;
  const reviewedCount = submissions.filter(s => s.status === 'Reviewed').length;
  const { pageIndex, pageSize } = table.getState().pagination;
  const totalFiltered = table.getFilteredRowModel().rows.length;

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList size={24} className="text-primary" />
            My Form Submissions
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Track the review status of your submitted forms</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin mr-1.5' : 'mr-1.5'} />Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Total Submitted', value: submissions.length, icon: '📋', color: '' },
          { label: 'Pending Review', value: newCount, icon: '⏳', color: newCount > 0 ? 'border-amber-200 bg-amber-50/60' : '' },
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

      {/* Reviewed banner */}
      {reviewedCount > 0 && (
        <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
          <CheckCircle2 className="text-green-600 shrink-0" size={18} />
          <p className="text-sm text-green-700">
            <span className="font-semibold">{reviewedCount} of your submission{reviewedCount > 1 ? 's have' : ' has'} been reviewed</span> by the admin team. Click any row to see details.
          </p>
        </div>
      )}

      {loading ? (
        <div className="space-y-2">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : submissions.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground border border-dashed border-border rounded-xl">
          <ClipboardList size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No submissions yet</p>
          <p className="text-sm mt-1">Your form submissions will appear here once you submit a form.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate('/')}>Go to Home</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Search */}
          <div className="flex gap-2">
            <Input
              placeholder="Search submissions…"
              value={globalFilter}
              onChange={e => setGlobalFilter(e.target.value)}
              className="h-8 w-full sm:w-64 text-sm"
            />
          </div>

          {/* Table */}
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  {table.getHeaderGroups().map(hg => (
                    <tr key={hg.id}>
                      {hg.headers.map(h => (
                        <th key={h.id}
                          className={`px-4 py-3 font-medium text-muted-foreground ${h.id === 'actions' ? 'text-right w-16' : 'text-left'}`}>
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
                        className={`border-t border-border transition-colors cursor-pointer ${i % 2 !== 0 ? 'bg-muted/20' : ''} hover:bg-muted/30`}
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

          {/* Pagination */}
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {totalFiltered === 0 ? 'No results'
                : `Showing ${pageIndex * pageSize + 1}–${Math.min((pageIndex + 1) * pageSize, totalFiltered)} of ${totalFiltered}`}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="h-7 w-7"
                onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                <ChevronLeft size={13} />
              </Button>
              <span className="px-2 min-w-[60px] text-center">{pageIndex + 1} / {Math.max(1, table.getPageCount())}</span>
              <Button variant="outline" size="icon" className="h-7 w-7"
                onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                <ChevronRight size={13} />
              </Button>
            </div>
          </div>
        </div>
      )}

      <SubmissionDetailDialog submission={selected} open={!!selected} onClose={() => setSelected(null)} />
    </div>
  );
}
