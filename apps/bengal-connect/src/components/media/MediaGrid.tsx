import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, X, ChevronLeft, ChevronRight, EyeOff, Image as ImageIcon, User, Trash2, Check, Lock } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import InteractionPanel from '@/components/InteractionPanel';

export interface MediaItem {
  id: string;
  title?: string;
  caption?: string;
  mediaType?: string;
  mediaUrl?: string;
  status?: string;
  uploadedBy?: string;
  visibility?: string | null;
}

interface Props {
  items: MediaItem[];
  isAdmin?: boolean;
  onToggleMedia?: (id: string, status: 'Draft' | 'Published') => void;
  onDeleteMedia?: (ids: string[]) => void;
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
      <video ref={videoRef} src={src} muted preload="metadata" crossOrigin="anonymous"
        className="absolute inset-0 w-0 h-0 opacity-0 pointer-events-none" />
      <canvas ref={canvasRef} className="hidden" />
      {thumb ? (
        <img src={thumb} alt="" className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full bg-muted flex items-center justify-center">
          <Play size={20} className="text-muted-foreground opacity-50" />
        </div>
      )}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="bg-black/50 backdrop-blur-sm rounded-full p-2.5 shadow-lg">
          <Play size={16} className="text-white fill-white" />
        </div>
      </div>
    </div>
  );
}

// ── Lightbox ───────────────────────────────────────────────────────────────────
function Lightbox({ items, index, onClose, onNav, isAdmin, onToggle, onDelete }: {
  items: MediaItem[];
  index: number;
  onClose: () => void;
  onNav: (dir: number) => void;
  isAdmin?: boolean;
  onToggle?: (id: string, status: 'Draft' | 'Published') => void;
  onDelete?: (id: string) => void;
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
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 text-white/70 shrink-0">
        <span className="text-sm font-medium">{index + 1} / {items.length}</span>
        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10 text-white transition-colors">
          <X size={20} />
        </button>
      </div>

      {/* Scrollable middle */}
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

        {/* Caption + admin controls */}
        <div className="shrink-0 text-center px-4 pt-1 pb-2 space-y-2">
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
          {isAdmin && (
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {onToggle && (
                <button
                  onClick={() => onToggle(item.id, item.status === 'Published' ? 'Draft' : 'Published')}
                  className={`text-xs px-3 py-1 rounded-full border transition-colors ${item.status === 'Published' ? 'border-primary/40 text-primary bg-primary/10' : 'border-white/20 text-white/50 bg-white/5'}`}
                >
                  {item.status === 'Published' ? '✓ Live' : '○ Draft — tap to publish'}
                </button>
              )}
              {onDelete && (
                <button
                  onClick={() => onDelete(item.id)}
                  className="text-xs px-3 py-1 rounded-full border border-destructive/50 text-destructive bg-destructive/10 hover:bg-destructive/20 transition-colors flex items-center gap-1.5"
                >
                  <Trash2 size={11} /> Delete
                </button>
              )}
            </div>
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

      {/* Pinned interaction bar */}
      <div className="shrink-0 border-t border-white/10 bg-black/60 backdrop-blur-sm px-4 py-3 max-w-xl mx-auto w-full">
        <InteractionPanel targetType="Gallery" targetId={item.id} theme="dark" />
      </div>
    </motion.div>
  );
}

// ── Grid ───────────────────────────────────────────────────────────────────────
export default function MediaGrid({ items, isAdmin, onToggleMedia, onDeleteMedia }: Props) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => { setSelectMode(false); setSelectedIds(new Set()); };

  const handleNav = (dir: number) => {
    setLightboxIdx(i => i === null ? 0 : (i + dir + items.length) % items.length);
  };

  const handleDeleteFromLightbox = (id: string) => {
    setLightboxIdx(null);
    setConfirmDeleteIds([id]);
  };

  const handleDeleteConfirmed = () => {
    if (!confirmDeleteIds) return;
    onDeleteMedia?.(confirmDeleteIds);
    exitSelectMode();
    setConfirmDeleteIds(null);
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <ImageIcon size={44} className="opacity-25" />
        <p className="text-sm">No media here yet.</p>
      </div>
    );
  }

  const allSelected = selectedIds.size === items.length;

  return (
    <>
      {/* Admin toolbar */}
      {isAdmin && onDeleteMedia && (
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          {!selectMode ? (
            <Button size="sm" variant="outline" onClick={() => setSelectMode(true)} className="h-8 text-xs gap-1.5">
              <Check size={13} /> Select
            </Button>
          ) : (
            <>
              <Button size="sm" variant="outline" onClick={() => allSelected ? setSelectedIds(new Set()) : setSelectedIds(new Set(items.map(i => i.id)))} className="h-8 text-xs">
                {allSelected ? 'Deselect All' : 'Select All'}
              </Button>
              {selectedIds.size > 0 && (
                <Button size="sm" variant="destructive" onClick={() => setConfirmDeleteIds(Array.from(selectedIds))} className="h-8 text-xs gap-1.5">
                  <Trash2 size={13} /> Delete {selectedIds.size} item{selectedIds.size !== 1 ? 's' : ''}
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={exitSelectMode} className="h-8 text-xs text-muted-foreground">
                Cancel
              </Button>
              {selectedIds.size > 0 && (
                <span className="text-xs text-muted-foreground ml-1">{selectedIds.size} of {items.length} selected</span>
              )}
            </>
          )}
        </div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
        {items.map((item, idx) => {
          const isDraft = isAdmin && item.status !== 'Published';
          const isSelected = selectedIds.has(item.id);
          return (
            <button
              key={item.id}
              onClick={() => {
                if (selectMode) { toggleSelect(item.id); return; }
                setLightboxIdx(idx);
              }}
              className={`relative aspect-square overflow-hidden rounded-xl border bg-muted group transition-all hover:scale-[1.02] hover:shadow-md active:scale-95
                ${isDraft ? 'opacity-60' : ''}
                ${isSelected ? 'border-primary ring-2 ring-primary ring-offset-1 scale-[1.02]' : 'border-border'}
              `}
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

              {/* Members Only badge */}
              {item.visibility === 'Members Only' && !isDraft && (
                <div className="absolute top-1.5 left-1.5 bg-blue-600/90 text-white text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm z-10">
                  <Lock size={8} /> Members
                </div>
              )}

              {/* Draft badge */}
              {isDraft && (
                <div className="absolute top-1.5 left-1.5 bg-background/90 text-foreground text-xs px-1.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm border border-border z-10">
                  <EyeOff size={9} /> Draft
                </div>
              )}

              {/* Select mode checkbox */}
              {isAdmin && selectMode && (
                <div className={`absolute top-1.5 right-1.5 z-20 w-5 h-5 rounded border-2 flex items-center justify-center shadow transition-colors
                  ${isSelected ? 'bg-primary border-primary' : 'bg-black/40 border-white'}`}>
                  {isSelected && <Check size={11} className="text-white" />}
                </div>
              )}

              {/* Per-item delete button (non-select mode, hover) */}
              {isAdmin && !selectMode && onDeleteMedia && (
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); setConfirmDeleteIds([item.id]); }}
                  className="absolute top-1.5 right-1.5 z-20 p-1 rounded-full bg-black/60 hover:bg-destructive text-white transition-colors opacity-0 group-hover:opacity-100 shadow"
                  title="Delete"
                >
                  <Trash2 size={12} />
                </button>
              )}

              {/* Title overlay */}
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

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && (
          <Lightbox
            items={items} index={lightboxIdx}
            onClose={() => setLightboxIdx(null)}
            onNav={handleNav}
            isAdmin={isAdmin}
            onToggle={onToggleMedia}
            onDelete={isAdmin && onDeleteMedia ? handleDeleteFromLightbox : undefined}
          />
        )}
      </AnimatePresence>

      {/* Delete confirmation */}
      <AlertDialog open={!!confirmDeleteIds} onOpenChange={open => !open && setConfirmDeleteIds(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {confirmDeleteIds?.length === 1 ? 'this item' : `${confirmDeleteIds?.length} items`}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDeleteIds?.length === 1
                ? 'This media item will be permanently deleted and cannot be recovered.'
                : `All ${confirmDeleteIds?.length} selected items will be permanently deleted and cannot be recovered.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirmed} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
