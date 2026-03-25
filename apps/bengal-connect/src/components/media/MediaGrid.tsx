import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, X, ChevronLeft, ChevronRight, EyeOff, Image as ImageIcon, User } from 'lucide-react';
import InteractionPanel from '@/components/InteractionPanel';

export interface MediaItem {
  id: string;
  title?: string;
  caption?: string;
  mediaType?: string;
  mediaUrl?: string;
  status?: string;
  uploadedBy?: string;
}

interface Props {
  items: MediaItem[];
  isAdmin?: boolean;
  onToggleMedia?: (id: string, status: 'Draft' | 'Published') => void;
}

// ── Video Thumbnail ────────────────────────────────────────────────────────────
function VideoThumbnail({ src, className }: { src: string; className?: string }) {
  const [thumb, setThumb] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const capture = useCallback(() => {
    const v = videoRef.current;
    const c = canvasRef.current;
    if (!v || !c) return;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.7);
    if (url !== 'data:,') setThumb(url);
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onMeta = () => { v.currentTime = 1; };
    const onSeeked = () => capture();
    v.addEventListener('loadedmetadata', onMeta);
    v.addEventListener('seeked', onSeeked);
    return () => {
      v.removeEventListener('loadedmetadata', onMeta);
      v.removeEventListener('seeked', onSeeked);
    };
  }, [capture]);

  return (
    <div className={`relative w-full h-full ${className ?? ''}`}>
      {/* Hidden video + canvas for frame extraction */}
      <video ref={videoRef} src={src} muted preload="metadata" crossOrigin="anonymous"
        className="absolute inset-0 w-0 h-0 opacity-0 pointer-events-none" />
      <canvas ref={canvasRef} className="hidden" />

      {/* Show extracted thumbnail or fallback */}
      {thumb ? (
        <img src={thumb} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-muted flex items-center justify-center">
          <Play size={20} className="text-muted-foreground opacity-50" />
        </div>
      )}

      {/* Play overlay badge */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="bg-black/50 backdrop-blur-sm rounded-full p-2.5 shadow-lg">
          <Play size={16} className="text-white fill-white" />
        </div>
      </div>
    </div>
  );
}

// ── Lightbox ───────────────────────────────────────────────────────────────────
function Lightbox({ items, index, onClose, onNav, isAdmin, onToggle }: {
  items: MediaItem[];
  index: number;
  onClose: () => void;
  onNav: (dir: number) => void;
  isAdmin?: boolean;
  onToggle?: (id: string, status: 'Draft' | 'Published') => void;
}) {
  const item = items[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onNav(-1);
      if (e.key === 'ArrowRight') onNav(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onNav]);

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col"
    >
      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-3 text-white/70 shrink-0">
        <span className="text-sm font-medium">{index + 1} / {items.length}</span>
        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10 text-white transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* ── Scrollable middle ── */}
      <div className="flex-1 flex flex-col min-h-0 overflow-y-auto">
        {/* Media */}
        <div className="flex-1 flex items-center justify-center relative min-h-0 px-12 sm:px-16 py-2">
          {items.length > 1 && (
            <>
              <button onClick={() => onNav(-1)} className="absolute left-2 sm:left-4 z-10 p-2 sm:p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
                <ChevronLeft size={20} />
              </button>
              <button onClick={() => onNav(1)} className="absolute right-2 sm:right-4 z-10 p-2 sm:p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors">
                <ChevronRight size={20} />
              </button>
            </>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.18 }}
              className="flex items-center justify-center w-full h-full"
            >
              {item.mediaType === 'Image' && item.mediaUrl ? (
                <img src={item.mediaUrl} alt={item.title} className="max-w-full max-h-[55vh] rounded-xl object-contain shadow-2xl" />
              ) : item.mediaType === 'Video' && item.mediaUrl ? (
                <video src={item.mediaUrl} controls autoPlay className="max-w-full max-h-[55vh] rounded-xl shadow-2xl" />
              ) : (
                <div className="text-white/30 flex flex-col items-center gap-2">
                  <ImageIcon size={48} /> <span className="text-sm">No media</span>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Caption + admin toggle */}
        <div className="shrink-0 text-center px-4 pt-1 pb-2 space-y-1.5">
          {(item.title || item.caption || item.uploadedBy) && (
            <div>
              {item.title && <p className="text-white font-semibold text-sm">{item.title}</p>}
              {item.caption && <p className="text-white/55 text-xs mt-0.5">{item.caption}</p>}
              {item.uploadedBy && (
                <p className="text-white/50 text-xs mt-1 flex items-center justify-center gap-1">
                  <User size={10} /> Uploaded by <span className="text-white/75 font-medium">{item.uploadedBy}</span>
                </p>
              )}
            </div>
          )}
          {isAdmin && onToggle && (
            <button
              onClick={() => onToggle(item.id, item.status === 'Published' ? 'Draft' : 'Published')}
              className={`text-xs px-3 py-1 rounded-full border transition-colors ${item.status === 'Published' ? 'border-primary/40 text-primary bg-primary/10' : 'border-white/20 text-white/50 bg-white/5'}`}
            >
              {item.status === 'Published' ? '✓ Live' : '○ Draft — tap to publish'}
            </button>
          )}
        </div>

        {/* Thumbnail strip */}
        {items.length > 1 && (
          <div className="shrink-0 flex gap-1.5 overflow-x-auto px-4 pb-3 justify-start sm:justify-center scrollbar-hide">
            {items.map((it, i) => (
              <button
                key={it.id} onClick={() => onNav(i - index)}
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${i === index ? 'border-primary scale-110' : 'border-transparent opacity-40 hover:opacity-75'}`}
              >
                {it.mediaType === 'Image' && it.mediaUrl
                  ? <img src={it.mediaUrl} alt="" className="w-full h-full object-cover" />
                  : it.mediaType === 'Video' && it.mediaUrl
                    ? <VideoThumbnail src={it.mediaUrl} className="w-full h-full" />
                    : <div className="w-full h-full bg-white/10 flex items-center justify-center"><Play size={10} className="text-white/60" /></div>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Pinned interaction bar ── */}
      <div className="shrink-0 border-t border-white/10 bg-black/60 backdrop-blur-sm px-4 py-3 max-w-xl mx-auto w-full">
        <InteractionPanel targetType="Gallery" targetId={item.id} theme="dark" />
      </div>
    </motion.div>
  );
}

// ── Grid ───────────────────────────────────────────────────────────────────────
export default function MediaGrid({ items, isAdmin, onToggleMedia }: Props) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const handleNav = (dir: number) => {
    setLightboxIdx(i => i === null ? 0 : (i + dir + items.length) % items.length);
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <ImageIcon size={44} className="opacity-25" />
        <p className="text-sm">No media here yet.</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
        {items.map((item, idx) => {
          const isDraft = isAdmin && item.status !== 'Published';
          return (
            <button
              key={item.id} onClick={() => setLightboxIdx(idx)}
              className={`relative aspect-square overflow-hidden rounded-xl border border-border bg-muted group transition-all hover:scale-[1.02] hover:shadow-md active:scale-95 ${isDraft ? 'opacity-60' : ''}`}
            >
              {item.mediaType === 'Image' && item.mediaUrl ? (
                <img src={item.mediaUrl} alt={item.title} className="w-full h-full object-cover" loading="lazy" />
              ) : item.mediaType === 'Video' && item.mediaUrl ? (
                <VideoThumbnail src={item.mediaUrl} className="absolute inset-0" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground/30">
                  <ImageIcon size={24} />
                </div>
              )}

              {isDraft && (
                <div className="absolute top-1.5 left-1.5 bg-background/90 text-foreground text-xs px-1.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm border border-border z-10">
                  <EyeOff size={9} /> Draft
                </div>
              )}
              {(item.title || item.uploadedBy) && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  {item.title && <p className="text-white text-xs font-semibold truncate leading-tight">{item.title}</p>}
                  {item.uploadedBy && (
                    <p className="text-white/65 text-[10px] truncate mt-0.5 flex items-center gap-1">
                      <User size={8} /> {item.uploadedBy}
                    </p>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {lightboxIdx !== null && (
          <Lightbox
            items={items} index={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
            onNav={handleNav}
            isAdmin={isAdmin}
            onToggle={onToggleMedia}
          />
        )}
      </AnimatePresence>
    </>
  );
}
