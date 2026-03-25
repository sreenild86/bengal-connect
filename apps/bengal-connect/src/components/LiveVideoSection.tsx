import { useEffect, useRef, useState } from 'react';
import { getLiveStatus, GetLiveStatusOutputType } from 'zite-endpoints-sdk';
import { Link } from 'react-router-dom';
import { Radio, Play, ChevronRight, Tv } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

type LiveStatus = GetLiveStatusOutputType;

/** Elapsed timer since live started */
function ElapsedTimer({ startedAt }: { startedAt: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    const update = () => setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60).toString().padStart(2, '0');
  const s = (elapsed % 60).toString().padStart(2, '0');
  return <span>{h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`}</span>;
}

/** Live feed card — shows the latest broadcast frame from the admin's camera */
function LiveFeedCard({ status }: { status: LiveStatus }) {
  const [frameUrl, setFrameUrl] = useState(status.liveCurrentFrameUrl);

  // Poll for frame updates every 6 seconds while live
  useEffect(() => {
    if (!status.isLive) return;
    const t = setInterval(async () => {
      try {
        const { getLiveStatus: fetchStatus } = await import('zite-endpoints-sdk');
        const s = await fetchStatus({});
        if (s.liveCurrentFrameUrl) setFrameUrl(s.liveCurrentFrameUrl);
      } catch {}
    }, 6000);
    return () => clearInterval(t);
  }, [status.isLive]);

  return (
    <div className="rounded-2xl overflow-hidden border border-destructive/40 shadow-lg bg-black relative">
      {/* Frame */}
      {frameUrl ? (
        <img
          key={frameUrl}
          src={frameUrl}
          alt="Live broadcast"
          className="w-full aspect-video object-cover"
        />
      ) : (
        <div className="w-full aspect-video flex flex-col items-center justify-center bg-gradient-to-br from-destructive/30 to-black gap-4">
          <Tv size={48} className="text-white/40" />
          <p className="text-white/60 text-sm">Connecting to live feed…</p>
        </div>
      )}

      {/* LIVE overlay badge */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-destructive text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        LIVE
      </div>

      {/* Elapsed time */}
      {status.liveStartedAt && (
        <div className="absolute top-3 right-3 bg-black/60 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
          <ElapsedTimer startedAt={status.liveStartedAt} />
        </div>
      )}

      {/* Bottom gradient info */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-4 py-4">
        <p className="text-white font-semibold text-sm sm:text-base flex items-center gap-2">
          <Radio size={14} className="animate-pulse text-destructive" />
          Live Event Broadcast — Community BBB
        </p>
        <p className="text-white/60 text-xs mt-0.5">Feed refreshes every ~6 seconds</p>
      </div>
    </div>
  );
}

/** Last recorded video card */
function LastVideoCard({ status }: { status: LiveStatus }) {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-card">
      <div className="relative aspect-video bg-black group cursor-pointer" onClick={() => { setPlaying(true); videoRef.current?.play(); }}>
        {!playing && (
          <>
            {status.liveThumbnailUrl ? (
              <img src={status.liveThumbnailUrl} alt="Live event" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <Radio size={48} className="text-muted-foreground opacity-30" />
              </div>
            )}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center group-hover:bg-black/55 transition-colors">
              <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <Play size={28} className="text-primary ml-1" fill="currentColor" />
              </div>
            </div>
          </>
        )}
        <video ref={videoRef} src={status.liveVideoUrl} controls
          className={`w-full h-full object-cover ${playing ? 'block' : 'hidden'}`} />
      </div>
      <div className="p-4 flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-semibold text-destructive uppercase tracking-wider bg-destructive/10 px-2 py-0.5 rounded-full">
            Last Live Event
          </span>
          <h3 className="font-semibold text-foreground text-sm sm:text-base mt-1 line-clamp-2">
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

  useEffect(() => {
    getLiveStatus({}).then(s => { setStatus(s); }).catch(() => {}).finally(() => setLoading(false));
    // Poll every 8 seconds to detect live start/stop
    const t = setInterval(() => {
      getLiveStatus({}).then(s => setStatus(s)).catch(() => {});
    }, 8000);
    return () => clearInterval(t);
  }, []);

  if (loading) return (
    <section className="container mx-auto px-4 py-8 max-w-5xl">
      <Skeleton className="h-7 w-44 mb-5" />
      <Skeleton className="w-full aspect-video rounded-2xl" />
    </section>
  );

  if (!status?.isLive && !status?.liveVideoUrl) return null;

  return (
    <section className="container mx-auto px-4 py-10 max-w-5xl">
      <div className="flex items-center gap-2 mb-5">
        <Radio size={20} className="text-destructive" />
        <h2 className="text-2xl font-bold text-foreground">
          {status.isLive ? 'Live Now' : 'Live Event Replay'}
        </h2>
        {status.isLive && (
          <span className="ml-1 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-destructive bg-destructive/10 border border-destructive/20 px-2.5 py-0.5 rounded-full animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-destructive inline-block" /> Live
          </span>
        )}
      </div>

      {status.isLive
        ? <LiveFeedCard status={status} />
        : <LastVideoCard status={status} />
      }
    </section>
  );
}
