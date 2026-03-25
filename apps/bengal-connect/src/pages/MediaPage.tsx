import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getPublicMedia, adminGetAllMedia, trackTelemetry } from 'zite-endpoints-sdk';
import type { AdminGetAllMediaOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Play, Image as ImageIcon, EyeOff } from 'lucide-react';
import { format } from 'date-fns';

type MediaItem = AdminGetAllMediaOutputType['media'][0];

export default function MediaPage() {
  const { user, isLoading } = useAuth();
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  const isAdmin = user?.role === 'Admin';

  useEffect(() => {
    if (isLoading) return;
    trackTelemetry({ eventType: 'page_view', page: '/media' }).catch(() => {});
    const fetch = isAdmin ? adminGetAllMedia({}) : getPublicMedia({});
    fetch.then(r => setMedia(r.media as MediaItem[])).finally(() => setLoading(false));
  }, [isLoading, isAdmin]);

  const filtered = media.filter(item => {
    if (!isAdmin || filter === 'all') return true;
    if (filter === 'published') return item.status === 'Published';
    if (filter === 'draft') return item.status !== 'Published';
    return true;
  });

  const publishedCount = media.filter(m => m.status === 'Published').length;
  const draftCount = media.filter(m => m.status !== 'Published').length;

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-1">Gallery</h1>
          <p className="text-muted-foreground">
            {isAdmin
              ? 'Admin view — showing all media including unpublished drafts.'
              : 'Photos and videos from our Bengali community events and celebrations.'}
          </p>
        </div>

        {/* Admin filter tabs */}
        {isAdmin && (
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1 text-sm shrink-0">
            {(['all', 'published', 'draft'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors ${
                  filter === f ? 'bg-background shadow text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {f === 'all' ? `All (${media.length})` : f === 'published' ? `Published (${publishedCount})` : `Drafts (${draftCount})`}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          {filter === 'draft' ? 'No draft media.' : filter === 'published' ? 'No published media.' : 'No media yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.map(item => {
            const isDraft = item.status !== 'Published';
            return (
              <button
                key={item.id}
                onClick={() => setSelected(item)}
                className={`relative group aspect-square rounded-xl overflow-hidden bg-muted shadow hover:shadow-md transition-shadow focus:outline-none ${isDraft && isAdmin ? 'ring-2 ring-dashed ring-border' : ''}`}
              >
                {/* Media thumbnail */}
                {item.mediaType === 'Image' && item.mediaUrl ? (
                  <img
                    src={item.mediaUrl}
                    alt={item.title}
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${isDraft ? 'opacity-60' : ''}`}
                  />
                ) : item.mediaType === 'Video' && item.mediaUrl ? (
                  <div className={`w-full h-full bg-primary/10 flex items-center justify-center ${isDraft ? 'opacity-60' : ''}`}>
                    <Play size={32} className="text-primary" />
                  </div>
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center">
                    <ImageIcon size={28} className="text-muted-foreground" />
                  </div>
                )}

                {/* Draft badge overlay — admin only */}
                {isAdmin && isDraft && (
                  <div className="absolute top-2 left-2 z-10">
                    <span className="flex items-center gap-1 bg-background/90 text-foreground text-xs font-semibold px-2 py-0.5 rounded-full border border-border shadow-sm">
                      <EyeOff size={10} /> Draft
                    </span>
                  </div>
                )}

                {/* Hover label */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                  <p className="text-white text-xs font-medium line-clamp-1">{item.title}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Preview dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selected?.title}
              {isAdmin && selected?.status !== 'Published' && (
                <Badge variant="secondary" className="text-xs font-medium flex items-center gap-1">
                  <EyeOff size={10} /> Draft — not public
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {selected?.mediaType === 'Image' && selected.mediaUrl && (
            <img src={selected.mediaUrl} alt={selected.title} className="w-full rounded-lg max-h-[60vh] object-contain" />
          )}
          {selected?.mediaType === 'Video' && selected.mediaUrl && (
            <video src={selected.mediaUrl} controls className="w-full rounded-lg max-h-[60vh]" />
          )}
          {!selected?.mediaUrl && (
            <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2 bg-muted rounded-lg">
              <ImageIcon size={32} />
              <p className="text-sm">No media URL set</p>
            </div>
          )}

          <div className="space-y-1">
            {selected?.caption && <p className="text-sm text-muted-foreground">{selected.caption}</p>}
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {selected?.uploadedAt && <span>{format(new Date(selected.uploadedAt), 'MMMM d, yyyy')}</span>}
              {isAdmin && (
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${selected?.status === 'Published' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-muted text-muted-foreground border-border'}`}>
                  {selected?.status ?? 'Draft'}
                </span>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
