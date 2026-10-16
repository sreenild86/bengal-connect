import { useEffect, useRef, useState } from 'react';
import { getLiveStatus, GetLiveStatusOutputType } from 'zitejs/api';
import { Link } from 'react-router-dom';
import { Radio, Play, ChevronRight, Wifi, WifiOff } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';

type LiveStatus = GetLiveStatusOutputType;
type Chunk = { index: number; url: string };

// ─── Elapsed timer ────────────────────────────────────────────────────────────
function ElapsedTimer({ startedAt }: { startedAt: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const start = new Date(startedAt).getTime();
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  const h = Math.floor(elapsed / 3600);
  const m = Math.floor((elapsed % 3600) / 60).toString().padStart(2, '0');
  const s = (elapsed % 60).toString().padStart(2, '0');
  return <span>{h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`}</span>;
}

// ─── MediaSource live player ───────────────────────────────────────────────────
function LivePlayer({
  initialChunks,
  mimeType,
  startedAt,
  onChunksPoll,
}: {
  initialChunks: Chunk[];
  mimeType: string;
  startedAt: string;
  onChunksPoll: () => Promise<Chunk[]>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const msRef = useRef<MediaSource | null>(null);
  const sbRef = useRef<SourceBuffer | null>(null);
  const appendQueue = useRef<ArrayBuffer[]>([]);
  const processedSet = useRef<Set<number>>(new Set());
  const isAppending = useRef(false);
  const [bufferStatus, setBufferStatus] = useState<'loading' | 'live' | 'error'>('loading');

  // Drain the append queue one buffer at a time
  const drainQueue = () => {
    const sb = sbRef.current;
    if (!sb || sb.updating || appendQueue.current.length === 0 || isAppending.current) return;
    isAppending.current = true;
    const buf = appendQueue.current.shift()!;
    try {
      sb.appendBuffer(buf);
    } catch {
      isAppending.current = false;
      drainQueue();
    }
  };

  // Fetch a chunk URL and enqueue the bytes
  const fetchAndEnqueue = async (url: string) => {
    try {
      const res = await fetch(url);
      const buf = await res.arrayBuffer();
      appendQueue.current.push(buf);
      drainQueue();
    } catch {
      // ignore fetch error for individual chunk
    }
  };

  // Seek to live edge: 2 s before the end of buffered range
  const seekToLiveEdge = () => {
    const video = videoRef.current;
    if (!video || video.buffered.length === 0) return;
    const end = video.buffered.end(video.buffered.length - 1);
    if (video.currentTime < end - 4) video.currentTime = Math.max(0, end - 2);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Graceful fallback: check MediaSource support
    if (!('MediaSource' in window)) {
      setBufferStatus('error');
      return;
    }

    // Normalize the MIME type so MediaSource can check it
    const effectiveMime = mimeType.replace(/;codecs=/, '; codecs=');
    if (!MediaSource.isTypeSupported(effectiveMime)) {
      setBufferStatus('error');
      return;
    }

    const ms = new MediaSource();
    msRef.current = ms;
    const objUrl = URL.createObjectURL(ms);
    video.src = objUrl;

    ms.addEventListener('sourceopen', () => {
      try {
        const sb = ms.addSourceBuffer(effectiveMime);
        sbRef.current = sb;

        sb.addEventListener('updateend', () => {
          isAppending.current = false;
          seekToLiveEdge();
          drainQueue();
          if (video.paused) video.play().catch(() => {});
          setBufferStatus('live');
        });

        sb.addEventListener('error', () => { isAppending.current = false; });

        // Seed with initial chunks (already sorted asc by index)
        initialChunks.forEach(c => {
          if (!processedSet.current.has(c.index)) {
            processedSet.current.add(c.index);
            fetchAndEnqueue(c.url);
          }
        });
      } catch {
        setBufferStatus('error');
      }
    }, { once: true });

    return () => {
      URL.revokeObjectURL(objUrl);
      try { if (ms.readyState === 'open') ms.endOfStream(); } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll for new chunks every 6 s
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const fresh = await onChunksPoll();
        fresh.forEach(c => {
          if (!processedSet.current.has(c.index)) {
            processedSet.current.add(c.index);
            fetchAndEnqueue(c.url);
          }
        });
      } catch {}
    }, 6000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onChunksPoll]);

  if (bufferStatus === 'error') {
    return (
      <div className="w-full aspect-video flex flex-col items-center justify-center bg-muted rounded-2xl gap-3 text-muted-foreground">
        <WifiOff size={36} className="opacity-40" />
        <p className="text-sm font-medium">Live streaming not supported on this browser.</p>
        <p className="text-xs opacity-70">Try Chrome or Edge for the best experience.</p>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden bg-black shadow-lg border border-destructive/30">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full aspect-video object-cover"
        onCanPlay={() => setBufferStatus('live')}
      />

      {/* LIVE badge */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-destructive text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        LIVE
      </div>

      {/* Elapsed */}
      {startedAt && (
        <div className="absolute top-3 right-3 bg-black/60 text-white text-xs px-2 py-1 rounded-full backdrop-blur-sm">
          <ElapsedTimer startedAt={startedAt} />
        </div>
      )}

      {/* Loading overlay */}
      {bufferStatus === 'loading' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3 text-white">
          <Wifi size={32} className="animate-pulse opacity-60" />
          <p className="text-sm font-medium">Connecting to live feed…</p>
          <p className="text-xs opacity-60">This may take a few seconds</p>
        </div>
      )}

      {/* Bottom info */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-4 py-4">
        <p className="text-white font-semibold text-sm sm:text-base flex items-center gap-2">
          <Radio size={14} className="animate-pulse text-destructive" />
          Live Event Broadcast — Community BBB
        </p>
        <p className="text-white/50 text-xs mt-0.5">~3–6 s latency · Chunked streaming</p>
      </div>
    </div>
  );
}

// ─── Last video card ────────────────────────────────────────────────────────────
function LastVideoCard({ status }: { status: LiveStatus }) {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-card">
      <div
        className="relative aspect-video bg-black group cursor-pointer"
        onClick={() => { setPlaying(true); videoRef.current?.play(); }}
      >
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

// ─── Main exported section ──────────────────────────────────────────────────────
export default function LiveVideoSection() {
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const s = await getLiveStatus({});
      setStatus(s);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    // One check per visit; keep polling only while a stream is actually live
    const init = setTimeout(refresh, 2500);
    return () => clearTimeout(init);
  }, []);

  const isLiveNow = !!status?.isLive;
  useEffect(() => {
    if (!isLiveNow) return;
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 120000);
    return () => clearInterval(poll);
  }, [isLiveNow]);

  if (loading) return (
    <section className="container mx-auto px-4 py-8 max-w-5xl">
      <Skeleton className="h-7 w-44 mb-5" />
      <Skeleton className="w-full aspect-video rounded-2xl" />
    </section>
  );

  // Hide section if no live session AND no saved videos
  if (!status?.isLive && !status?.hasAnyLiveVideos) return null;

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

      {status.isLive ? (
        <LivePlayer
          initialChunks={status.liveChunks}
          mimeType={status.liveStreamMimeType}
          startedAt={status.liveStartedAt}
          onChunksPoll={async () => {
            const s = await getLiveStatus({});
            return s.liveChunks;
          }}
        />
      ) : (
        <LastVideoCard status={status} />
      )}
    </section>
  );
}
