import { useEffect, useState } from 'react';
import { getPublicMedia, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicMediaOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Play, Image as ImageIcon } from 'lucide-react';
import { format } from 'date-fns';

type MediaItem = GetPublicMediaOutputType['media'][0];

export default function MediaPage() {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MediaItem | null>(null);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/media' }).catch(() => {});
    getPublicMedia({}).then(r => setMedia(r.media)).finally(() => setLoading(false));
  }, []);

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <h1 className="text-3xl font-bold mb-2">Gallery</h1>
      <p className="text-muted-foreground mb-8">Photos and videos from our Bengali community events and celebrations.</p>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}
        </div>
      ) : media.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No media published yet.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {media.map(item => (
            <button key={item.id} onClick={() => setSelected(item)} className="relative group aspect-square rounded-xl overflow-hidden bg-muted shadow hover:shadow-md transition-shadow focus:outline-none">
              {item.mediaType === 'Image' && item.mediaUrl ? (
                <img src={item.mediaUrl} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
              ) : item.mediaType === 'Video' ? (
                <div className="w-full h-full bg-primary/10 flex items-center justify-center">
                  <Play size={32} className="text-primary" />
                </div>
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center"><ImageIcon size={28} className="text-muted-foreground" /></div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                <p className="text-white text-xs font-medium line-clamp-1">{item.title}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selected?.title}</DialogTitle>
          </DialogHeader>
          {selected?.mediaType === 'Image' && selected.mediaUrl && (
            <img src={selected.mediaUrl} alt={selected.title} className="w-full rounded-lg max-h-[60vh] object-contain" />
          )}
          {selected?.mediaType === 'Video' && selected.mediaUrl && (
            <video src={selected.mediaUrl} controls className="w-full rounded-lg max-h-[60vh]" />
          )}
          {selected?.caption && <p className="text-sm text-muted-foreground">{selected.caption}</p>}
          {selected?.uploadedAt && <p className="text-xs text-muted-foreground">{format(new Date(selected.uploadedAt), 'MMMM d, yyyy')}</p>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
