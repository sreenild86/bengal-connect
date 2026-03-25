import { useEffect, useState } from 'react';
import { adminGetStories, adminModerateStory, adminDeleteStory } from 'zite-endpoints-sdk';
import type { AdminGetStoriesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Clock, Trash2, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';

type Story = AdminGetStoriesOutputType['stories'][0];

const STATUS_FILTER_OPTIONS = ['All', 'Pending', 'Published', 'Rejected'];

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  Pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700 border-amber-200', icon: <Clock size={11} /> },
  Published: { label: 'Published', color: 'bg-green-100 text-green-700 border-green-200', icon: <CheckCircle2 size={11} /> },
  Rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700 border-red-200', icon: <XCircle size={11} /> },
};

export default function StoriesAdminPanel() {
  const [stories, setStories] = useState<Story[]>([]);
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [loading, setLoading] = useState(true);
  const [previewStory, setPreviewStory] = useState<Story | null>(null);
  const [previewImgIndex, setPreviewImgIndex] = useState(0);
  const [moderating, setModerating] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});

  const load = () => {
    setLoading(true);
    adminGetStories({ status: statusFilter })
      .then(r => setStories(r.stories))
      .catch(() => toast.error('Failed to load stories'))
      .finally(() => setLoading(false));
  };

  useEffect(load, [statusFilter]);

  const moderate = async (id: string, status: 'Published' | 'Rejected' | 'Pending') => {
    setModerating(id);
    try {
      await adminModerateStory({ id, status, adminNote: adminNotes[id] ?? '' });
      toast.success(`Story ${status === 'Published' ? 'published' : status === 'Rejected' ? 'rejected' : 'reset to pending'}!`);
      load();
    } catch {
      toast.error('Action failed.');
    } finally {
      setModerating(null);
    }
  };

  const doDelete = async () => {
    if (!deleteId) return;
    try {
      await adminDeleteStory({ id: deleteId });
      toast.success('Story deleted.');
      setDeleteId(null);
      load();
    } catch {
      toast.error('Delete failed.');
    }
  };

  return (
    <div>
      {/* Filter bar */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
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
        <span className="text-xs text-muted-foreground ml-auto">{stories.length} stories</span>
      </div>

      {loading ? (
        <div className="space-y-3">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : stories.length === 0 ? (
        <p className="text-muted-foreground text-sm text-center py-10">No stories found.</p>
      ) : (
        <div className="space-y-4">
          {stories.map(story => {
            const cfg = STATUS_CONFIG[story.status] ?? STATUS_CONFIG['Pending'];
            return (
              <div key={story.id} className="border border-border rounded-xl p-4 bg-card space-y-3">
                {/* Top row */}
                <div className="flex items-start gap-3">
                  {story.imageUrls.length > 0 && (
                    <img src={story.imageUrls[0]} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0 border border-border" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border flex items-center gap-1 ${cfg.color}`}>
                        {cfg.icon}{cfg.label}
                      </span>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{story.category}</span>
                      {story.submittedAt && (
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(story.submittedAt), 'MMM d, yyyy · h:mm a')}
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-sm">{story.title}</p>
                    <p className="text-xs text-muted-foreground">by {story.authorName} · {story.authorEmail}</p>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{story.content}</p>
                  </div>
                </div>

                {/* Admin note */}
                <Textarea
                  placeholder="Admin note (optional — visible to author)"
                  rows={1}
                  value={adminNotes[story.id] ?? story.adminNote ?? ''}
                  onChange={e => setAdminNotes(n => ({ ...n, [story.id]: e.target.value }))}
                  className="text-xs resize-none"
                />

                {/* Actions */}
                <div className="flex items-center gap-2 flex-wrap">
                  <Button size="sm" onClick={() => { setPreviewStory(story); setPreviewImgIndex(0); }} variant="outline" className="gap-1.5">
                    <Eye size={13} />Preview
                  </Button>
                  {story.status !== 'Published' && (
                    <Button size="sm" onClick={() => moderate(story.id, 'Published')} disabled={moderating === story.id} className="bg-green-600 hover:bg-green-700 text-white gap-1.5">
                      <CheckCircle2 size={13} />Publish
                    </Button>
                  )}
                  {story.status !== 'Rejected' && (
                    <Button size="sm" variant="outline" onClick={() => moderate(story.id, 'Rejected')} disabled={moderating === story.id} className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/5">
                      <XCircle size={13} />Reject
                    </Button>
                  )}
                  {story.status !== 'Pending' && (
                    <Button size="sm" variant="outline" onClick={() => moderate(story.id, 'Pending')} disabled={moderating === story.id}>
                      Reset to Pending
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setDeleteId(story.id)} className="ml-auto text-destructive hover:text-destructive hover:bg-destructive/5">
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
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
            <div className="p-5">
              <DialogHeader>
                <DialogTitle>{previewStory.title}</DialogTitle>
                <p className="text-sm text-muted-foreground">by {previewStory.authorName} · {previewStory.category}</p>
              </DialogHeader>
              <div className="mt-4 text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{previewStory.content}</div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Delete confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={open => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this story?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone. The story will be permanently deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={doDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
