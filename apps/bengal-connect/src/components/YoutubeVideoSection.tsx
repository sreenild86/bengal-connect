import { useEffect, useRef, useState } from 'react';
import { getYoutubeVideos } from 'zitejs/api';
import type { GetYoutubeVideosOutputType } from 'zitejs/api';
import { Dialog, DialogContent } from '@project/components/ui/dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Play, ChevronLeft, ChevronRight, Youtube } from 'lucide-react';

type Video = GetYoutubeVideosOutputType['videos'][0];

function extractYoutubeId(url: string): string | null {
  const patterns = [
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

function VideoCard({ video, onClick }: { video: Video; onClick: () => void }) {
  const videoId = extractYoutubeId(video.youTubeUrl);
  const thumb = videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : '';

  return (
    <div
      onClick={onClick}
      className="shrink-0 w-[72vw] sm:w-[300px] md:w-[320px] snap-start cursor-pointer group rounded-2xl overflow-hidden border border-border bg-card shadow-sm hover:shadow-lg transition-all duration-200"
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-muted overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={video.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={e => { (e.currentTarget as HTMLImageElement).src = ''; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted">
            <Youtube size={36} className="text-muted-foreground/40" />
          </div>
        )}
        {/* Dark overlay */}
        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-colors" />
        {/* Play button */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform duration-200">
            <Play size={22} className="text-white ml-1" fill="white" />
          </div>
        </div>
      </div>
      {/* Info */}
      <div className="px-4 py-3">
        <p className="font-semibold text-sm line-clamp-2 text-foreground">{video.title}</p>
        {video.description && (
          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{video.description}</p>
        )}
      </div>
    </div>
  );
}

export default function YoutubeVideoSection() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    // Delay to avoid competing with other homepage data fetches (rate-limit headroom)
    const t = setTimeout(() => {
      getYoutubeVideos({ })
        .then(r => setVideos(r.videos))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 1000);
    return () => clearTimeout(t);
  }, []);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => { el.removeEventListener('scroll', checkScroll); window.removeEventListener('resize', checkScroll); };
  }, [videos]);

  const scroll = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -340 : 340, behavior: 'smooth' });
  };

  const activeId = activeVideo ? extractYoutubeId(activeVideo.youTubeUrl) : null;

  if (!loading && videos.length === 0) return null;

  return (
    <section className="py-12 bg-background">
      <div className="container mx-auto px-4 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-red-600">
              <Youtube size={18} className="text-white" />
            </span>
            Community Videos
          </h2>
          {/* Desktop arrow controls */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={() => scroll('left')}
              disabled={!canScrollLeft}
              className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => scroll('right')}
              disabled={!canScrollRight}
              className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-foreground transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Scrollable row */}
        {loading ? (
          <div className="flex gap-4 overflow-hidden">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="shrink-0 w-[72vw] sm:w-[300px] md:w-[320px] rounded-2xl overflow-hidden">
                <Skeleton className="aspect-video w-full" />
                <div className="p-3 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            ref={scrollRef}
            className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {videos.map(video => (
              <VideoCard key={video.id} video={video} onClick={() => setActiveVideo(video)} />
            ))}
          </div>
        )}

        {/* Mobile scroll hint */}
        {!loading && videos.length > 1 && (
          <p className="text-xs text-muted-foreground text-center mt-3 sm:hidden">
            ← Swipe to see more videos →
          </p>
        )}
      </div>

      {/* Video player dialog */}
      <Dialog open={!!activeVideo} onOpenChange={open => { if (!open) setActiveVideo(null); }}>
        <DialogContent className="max-w-3xl w-[95vw] p-0 overflow-hidden rounded-2xl gap-0">
          <div className="aspect-video w-full bg-black">
            {activeId && (
              <iframe
                src={`https://www.youtube.com/embed/${activeId}?autoplay=1&rel=0&modestbranding=1`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                title={activeVideo?.title ?? 'YouTube Video'}
              />
            )}
          </div>
          {(activeVideo?.title || activeVideo?.description) && (
            <div className="px-5 py-4 bg-card border-t border-border">
              {activeVideo.title && <p className="font-semibold text-base">{activeVideo.title}</p>}
              {activeVideo.description && (
                <p className="text-sm text-muted-foreground mt-1">{activeVideo.description}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
