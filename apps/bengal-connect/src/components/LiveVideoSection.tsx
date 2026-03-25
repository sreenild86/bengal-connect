import { useEffect, useRef, useState } from 'react';
import { getLiveStatus, GetLiveStatusOutputType } from 'zite-endpoints-sdk';
import { Link } from 'react-router-dom';
import { Radio, Play, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

type LiveStatus = GetLiveStatusOutputType;

function LiveBanner({ startedAt }: { startedAt: string }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    const update = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  const fmt = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return h > 0 ? `${h}:${m}:${sec}` : `${m}:${sec}`;
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-destructive/90 to-destructive border border-destructive shadow-lg">
      {/* Animated background rings */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-64 h-64 rounded-full border-4 border-white/10 animate-ping opacity-30" />
        <div className="absolute w-96 h-96 rounded-full border-4 border-white/5 animate-ping opacity-20" style={{ animationDelay: '0.5s' }} />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center text-white text-center py-16 px-6 gap-4">
        {/* Live badge */}
        <div className="flex items-center gap-2 bg-white/20 backdrop-blur-sm border border-white/30 rounded-full px-4 py-1.5">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
          </span>
          <span className="text-sm font-bold tracking-widest uppercase">Live Now</span>
        </div>

        <h2 className="text-2xl sm:text-4xl font-bold drop-shadow-md">🎥 Live Event Broadcast</h2>
        <p className="text-white/80 text-sm sm:text-base max-w-md">
          A live event is currently being streamed. Tune in and enjoy the experience!
        </p>

        {elapsed > 0 && (
          <div className="flex items-center gap-2 text-white/70 text-sm">
            <Radio size={14} className="animate-pulse" />
            Live for {fmt(elapsed)}
          </div>
        )}
      </div>
    </div>
  );
}

function LastVideoCard({ status }: { status: LiveStatus }) {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handlePlay = () => {
    setPlaying(true);
    videoRef.current?.play();
  };

  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-card">
      <div className="relative aspect-video bg-black group cursor-pointer" onClick={handlePlay}>
        {/* Thumbnail overlay */}
        {!playing && (
          <>
            {status.liveThumbnailUrl ? (
              <img
                src={status.liveThumbnailUrl}
                alt="Live event thumbnail"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <Radio size={48} className="text-muted-foreground opacity-30" />
              </div>
            )}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/50 transition-colors">
              <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <Play size={28} className="text-primary ml-1" fill="currentColor" />
              </div>
            </div>
          </>
        )}
        <video
          ref={videoRef}
          src={status.liveVideoUrl}
          controls
          className={`w-full h-full object-cover ${playing ? 'block' : 'hidden'}`}
          onPlay={() => setPlaying(true)}
          onPause={() => {}}
        />
      </div>

      <div className="p-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-destructive uppercase tracking-wider bg-destructive/10 px-2 py-0.5 rounded-full">
              Last Live Event
            </span>
          </div>
          <h3 className="font-semibold text-foreground text-sm sm:text-base line-clamp-2">
            {status.liveVideoTitle || 'Community Live Event'}
          </h3>
        </div>
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link to="/media" className="flex items-center gap-1 text-xs">
            Gallery <ChevronRight size={14} />
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default function LiveVideoSection() {
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const s = await getLiveStatus({});
      setStatus(s);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <section className="container mx-auto px-4 py-8 max-w-5xl">
        <Skeleton className="h-8 w-48 mb-4" />
        <Skeleton className="h-64 rounded-2xl" />
      </section>
    );
  }

  // Hide section if nothing to show
  if (!status?.isLive && !status?.liveVideoUrl) return null;

  return (
    <section className="container mx-auto px-4 py-10 max-w-5xl">
      <div className="flex items-center gap-2 mb-5">
        <Radio size={20} className="text-destructive" />
        <h2 className="text-2xl font-bold text-foreground">
          {status.isLive ? 'Live Now' : 'Live Event Replay'}
        </h2>
        {status.isLive && (
          <span className="ml-2 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-destructive bg-destructive/10 border border-destructive/20 px-2 py-0.5 rounded-full animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-destructive inline-block" /> Live
          </span>
        )}
      </div>

      {status.isLive ? (
        <LiveBanner startedAt={status.liveStartedAt} />
      ) : (
        <LastVideoCard status={status} />
      )}
    </section>
  );
}
