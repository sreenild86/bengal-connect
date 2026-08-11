import { useEffect, useState, useCallback } from 'react';
import { adminGetStories, adminModerateStory, adminDeleteStory } from 'zitejs/api';
import type { AdminGetStoriesOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Eye, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import AdminTable from '@/components/admin/AdminTable';
import { useDebouncedCallback } from 'use-debounce';

type Story = AdminGetStoriesOutputType['stories'][0];

const STATUS_FILTER_OPTIONS = ['All', 'Pending', 'Published', 'Rejected'];

const COLUMNS = ['title', 'authorDisplay', 'authorEmail', 'category', 'status', 'submittedAt'];
const LABELS: Record<string, string> = {
  title: 'Title',
  authorDisplay: 'Author',
  authorEmail: 'Email',
  category: 'Category',
  status: 'Status',
  submittedAt: 'Submitted',
};

export default function StoriesAdminPanel() {
  const [stories, setStories] = useState<Story[]>([]);
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [loading, setLoading] = useState(true);
  const [previewStory, setPreviewStory] = useState<Story | null>(null);
  const [previewImgIndex, setPreviewImgIndex] = useState(0);
  const [moderating, setModerating] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const fetchData = useCallback(async (p: number, ps: number, q: string, status: string) => {
    setLoading(true);
    try {
      const r = await adminGetStories({ status, page: p, pageSize: ps, search: q || undefined });
      setStories(r.stories);
      setPage(r.page);
      setPageSize(r.pageSize);
      setTotal(r.total);
      setTotalPages(r.totalPages);
    } catch { toast.error('Failed to load stories'); }
    finally { setLoading(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback((q: string) => {
    setSearch(q); setPage(1); fetchData(1, pageSize, q, statusFilter);
  }, 400);

  useEffect(() => {
    setPage(1); setSearch(''); setSearchInput('');
    fetchData(1, pageSize, '', statusFilter);
  }, [statusFilter]);

  const refresh = () => fetchData(page, pageSize, search, statusFilter);

  const moderate = async (id: string, status: 'Published' | 'Rejected' | 'Pending') => {
    setModerating(id);
    try {
      await adminModerateStory({ id, status, adminNote: adminNotes[id] ?? '' });
      toast.success(`Story ${status === 'Published' ? 'published' : status === 'Rejected' ? 'rejected' : 'reset to pending'}!`);
      refresh();
    } catch {
      toast.error('Action failed.');
    } finally {
      setModerating(null);
    }
  };

  const doDelete = async (id: string) => {
    try {
      await adminDeleteStory({ id });
      toast.success('Story deleted.');
      refresh();
    } catch {
      toast.error('Delete failed.');
    }
  };

  // Convert stories to AdminTable rows
  const rows = stories.map(s => ({
    ...s,
    submittedAt: s.submittedAt ? format(new Date(s.submittedAt), 'MMM d, yyyy') : '—',
    authorEmail: s.authorEmail ?? '—',
    authorDisplay: s.anonymous ? `${s.authorName} 👁️ [Anon]` : s.authorName,
  })) as Record<string, unknown>[];

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-sm text-muted-foreground">Filter:</span>
        {STATUS_FILTER_OPTIONS.map(opt => (
          <button
            key={opt}
            onClick={() => setStatusFilter(opt)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              statusFilter === opt
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
            }`}
          >
            {opt}
          </button>
        ))}
        <Button variant="outline" size="sm" onClick={refresh} className="ml-auto h-8 gap-1.5">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </Button>
        <span className="text-xs text-muted-foreground">{total} stories</span>
      </div>

      {/* Admin note inputs (per story, shown above table) */}
      {stories.length > 0 && (
        <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Admin Notes (optional — enter per story)</p>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {stories.map(story => (
              <div key={story.id} className="flex items-center gap-2">
                <span className="text-xs text-foreground w-36 truncate shrink-0">{story.title}</span>
                <Textarea
                  placeholder="Note…"
                  rows={1}
                  value={adminNotes[story.id] ?? story.adminNote ?? ''}
                  onChange={e => setAdminNotes(n => ({ ...n, [story.id]: e.target.value }))}
                  className="text-xs resize-none flex-1 min-h-0 py-1.5"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {!stories.length && loading ? (
        <div className="space-y-2">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
      ) : (
        <AdminTable
          rows={rows}
          columns={COLUMNS}
          labels={LABELS}
          onDelete={doDelete}
          searchPlaceholder="Search stories…"
          extraActions={row => {
            const story = stories.find(s => s.id === row.id);
            if (!story) return null;
            return (
              <>
                <Button size="icon" variant="ghost" className="h-7 w-7" title="Preview"
                  onClick={() => { setPreviewStory(story); setPreviewImgIndex(0); }}>
                  <Eye size={13} />
                </Button>
                {story.status !== 'Published' && (
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" title="Publish"
                    disabled={moderating === story.id}
                    onClick={() => moderate(story.id, 'Published')}>
                    <CheckCircle2 size={13} />
                  </Button>
                )}
                {story.status !== 'Rejected' && (
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" title="Reject"
                    disabled={moderating === story.id}
                    onClick={() => moderate(story.id, 'Rejected')}>
                    <XCircle size={13} />
                  </Button>
                )}
              </>
            );
          }}
          serverPagination={{
            page, totalPages, total, pageSize, search: searchInput, loading,
            onPageChange: p => { setPage(p); fetchData(p, pageSize, search, statusFilter); },
            onPageSizeChange: ps => { setPageSize(ps); setPage(1); fetchData(1, ps, search, statusFilter); },
            onSearchChange: q => { setSearchInput(q); debouncedSearch(q); },
          }}
        />
      )}

      {/* Preview modal */}
      {previewStory && (
        <Dialog open onOpenChange={open => !open && setPreviewStory(null)}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto p-0">
            {previewStory.imageUrls.length > 0 && (
              <div className="relative aspect-video bg-muted">
                <img src={previewStory.imageUrls[previewImgIndex]} alt="" className="w-full h-full object-cover" />
                {previewStory.imageUrls.length > 1 && (
                  <>
                    <button onClick={() => setPreviewImgIndex(i => (i - 1 + previewStory.imageUrls.length) % previewStory.imageUrls.length)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/40 text-white rounded-full p-1.5">
                      <ChevronLeft size={16} />
                    </button>
                    <button onClick={() => setPreviewImgIndex(i => (i + 1) % previewStory.imageUrls.length)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/40 text-white rounded-full p-1.5">
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
              </div>
            )}
            <div className="p-5 space-y-4">
              <DialogHeader>
                <DialogTitle>{previewStory.title}</DialogTitle>
                <p className="text-sm text-muted-foreground">
                  by {previewStory.authorName}
                  {previewStory.anonymous && (
                    <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-muted border border-border font-medium text-muted-foreground">
                      👁️ Anonymous post
                    </span>
                  )}
                  {' '}· {previewStory.category}
                </p>
              </DialogHeader>
              <div className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{previewStory.content}</div>

              {/* Moderate actions in modal */}
              <div className="flex gap-2 pt-2 border-t border-border flex-wrap">
                {previewStory.status !== 'Published' && (
                  <Button size="sm" className="gap-1.5 bg-green-600 hover:bg-green-700 text-white flex-1"
                    onClick={() => { moderate(previewStory.id, 'Published'); setPreviewStory(null); }}>
                    <CheckCircle2 size={13} />Publish
                  </Button>
                )}
                {previewStory.status !== 'Rejected' && (
                  <Button size="sm" variant="outline" className="gap-1.5 border-destructive/40 text-destructive flex-1"
                    onClick={() => { moderate(previewStory.id, 'Rejected'); setPreviewStory(null); }}>
                    <XCircle size={13} />Reject
                  </Button>
                )}
                {previewStory.status !== 'Pending' && (
                  <Button size="sm" variant="outline"
                    onClick={() => { moderate(previewStory.id, 'Pending'); setPreviewStory(null); }}>
                    Reset to Pending
                  </Button>
                )}
                <Button size="sm" variant="ghost" className="flex-1" onClick={() => setPreviewStory(null)}>Close</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
