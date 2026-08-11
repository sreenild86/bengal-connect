import { useEffect, useState } from 'react';
import { adminGetLiveVideos, adminDeleteMedia, AdminGetLiveVideosOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { toast } from 'sonner';
import { Trash2, Video, Play } from 'lucide-react';
import { format } from 'date-fns';

type LiveVideo = AdminGetLiveVideosOutputType['videos'][0];

export default function LiveVideosManager({ refreshKey }: { refreshKey: number }) {
  const [videos, setVideos] = useState<LiveVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetLiveVideos({});
      setVideos(res.videos);
    } catch {
      toast.error('Failed to load live videos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [refreshKey]);

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await adminDeleteMedia({ id });
      setVideos(v => v.filter(x => x.id !== id));
      if (playingId === id) setPlayingId(null);
      toast.success('Video deleted');
    } catch {
      toast.error('Failed to delete video');
    } finally {
      setDeleting(null);
    }
  };

  if (loading) return <div className="space-y-3">{Array(2).fill(0).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>;
  if (videos.length === 0) return (
    <div className="text-center py-10 text-muted-foreground border border-dashed border-border rounded-xl">
      <Video size={28} className="mx-auto mb-2 opacity-30" />
      <p className="text-sm">No recordings saved yet.</p>
    </div>
  );

  return (
    <div className="space-y-3">
      {videos.map(v => (
        <div key={v.id} className="border border-border rounded-xl overflow-hidden bg-card">
          <div className="flex items-center gap-3 p-3">
            <div className="w-16 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden">
              <Video size={20} className="text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{v.title}</p>
              {v.uploadedAt && (
                <p className="text-xs text-muted-foreground">
                  {format(new Date(v.uploadedAt), 'MMM d, yyyy · h:mm a')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                className="gap-1 text-xs"
                onClick={() => setPlayingId(playingId === v.id ? null : v.id)}
              >
                <Play size={12} />
                {playingId === v.id ? 'Hide' : 'Play'}
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" disabled={deleting === v.id}>
                    <Trash2 size={14} />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this recording?</AlertDialogTitle>
                    <AlertDialogDescription>
                      "{v.title}" will be permanently deleted from the Gallery. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => handleDelete(v.id)} className="bg-destructive hover:bg-destructive/90">
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
          {playingId === v.id && v.mediaUrl && (
            <video
              src={v.mediaUrl}
              controls
              autoPlay
              className="w-full border-t border-border max-h-72 bg-black"
            />
          )}
        </div>
      ))}
    </div>
  );
}
