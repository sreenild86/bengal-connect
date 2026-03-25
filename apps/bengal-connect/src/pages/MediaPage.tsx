import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getMediaGallery, adminGetMediaGallery, adminToggleStatus, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetMediaGalleryOutputType, AdminGetMediaGalleryOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft, ChevronRight, FolderOpen, Image as ImageIcon,
  Play, FolderPlus, EyeOff, Globe, CalendarDays, Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import FolderFormModal from '@/components/media/FolderFormModal';

type GalleryFolder = GetMediaGalleryOutputType['folders'][0];
type GalleryMedia = GetMediaGalleryOutputType['unfolderedMedia'][0];
type AdminFolder = AdminGetMediaGalleryOutputType['folders'][0];
type AdminMedia = AdminGetMediaGalleryOutputType['unfolderedMedia'][0];
type AnyFolder = GalleryFolder | AdminFolder;
type AnyMedia = GalleryMedia | AdminMedia;

function getStatus(item: AnyMedia | AnyFolder): string | undefined {
  return (item as AdminMedia)?.status;
}

// ── Folder Sidebar ────────────────────────────────────────────────────────────
function FolderSidebar({
  folders, selectedId, onSelect, isAdmin, onToggleFolder, onEditFolder, onNewFolder,
}: {
  folders: AnyFolder[];
  selectedId: string | 'all';
  onSelect: (id: string | 'all') => void;
  isAdmin: boolean;
  onToggleFolder?: (id: string, status: 'Draft' | 'Published') => void;
  onEditFolder?: (f: AnyFolder) => void;
  onNewFolder?: () => void;
}) {
  return (
    <aside className="w-full md:w-64 lg:w-72 shrink-0 flex flex-col gap-1">
      {isAdmin && (
        <Button size="sm" variant="outline" className="mb-2 w-full" onClick={onNewFolder}>
          <FolderPlus size={14} className="mr-1.5" /> New Folder
        </Button>
      )}

      {/* All Folders */}
      <button
        onClick={() => onSelect('all')}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors w-full ${
          selectedId === 'all'
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'hover:bg-muted text-foreground'
        }`}
      >
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <Layers size={16} className={selectedId === 'all' ? 'text-primary-foreground' : 'text-primary'} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm">All Folders</p>
          <p className={`text-xs ${selectedId === 'all' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
            {folders.reduce((a, f) => a + f.media.length, 0)} items
          </p>
        </div>
      </button>

      {folders.map(folder => {
        const active = selectedId === folder.id;
        const isDraft = isAdmin && getStatus(folder as unknown as AnyMedia) !== 'Published';
        const cover = folder.media.find(m => m.mediaType === 'Image' && m.mediaUrl)?.mediaUrl;
        return (
          <div key={folder.id} className="relative group/folder">
            <button
              onClick={() => onSelect(folder.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors w-full ${
                active ? 'bg-primary text-primary-foreground shadow-sm' : 'hover:bg-muted text-foreground'
              } ${isDraft ? 'opacity-70' : ''}`}
            >
              <div className="w-9 h-9 rounded-lg overflow-hidden bg-muted shrink-0">
                {cover
                  ? <img src={cover} alt="" className="w-full h-full object-cover" />
                  : <div className="w-full h-full flex items-center justify-center"><FolderOpen size={16} className="text-muted-foreground" /></div>}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{folder.folderName ?? 'Untitled'}</p>
                <p className={`text-xs truncate ${active ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                  {folder.eventTitle
                    ? <span className="flex items-center gap-1"><CalendarDays size={9} />{folder.eventTitle}</span>
                    : `${folder.media.length} item${folder.media.length !== 1 ? 's' : ''}`}
                </p>
              </div>
              {isDraft && <EyeOff size={12} className="shrink-0 opacity-60" />}
            </button>

            {/* Admin controls on hover */}
            {isAdmin && (
              <div className="absolute right-1 top-1/2 -translate-y-1/2 hidden group-hover/folder:flex items-center gap-1 bg-background/95 rounded-lg px-1 py-0.5 shadow border border-border z-10">
                <button
                  className="text-xs px-1.5 py-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  onClick={e => { e.stopPropagation(); onEditFolder?.(folder); }}
                >Edit</button>
                <button
                  className={`text-xs px-1.5 py-0.5 rounded ${getStatus(folder as unknown as AnyMedia) === 'Published' ? 'text-green-700 hover:bg-green-50' : 'text-muted-foreground hover:bg-muted'}`}
                  onClick={e => {
                    e.stopPropagation();
                    onToggleFolder?.(folder.id, getStatus(folder as unknown as AnyMedia) === 'Published' ? 'Draft' : 'Published');
                  }}
                >
                  {getStatus(folder as unknown as AnyMedia) === 'Published' ? <Globe size={11} /> : '○'}
                </button>
              </div>
            )}
          </div>
        );
      })}

      {folders.length === 0 && !isAdmin && (
        <p className="text-xs text-muted-foreground px-3 py-2">No folders yet.</p>
      )}
    </aside>
  );
}

// ── Flipbook Viewer ───────────────────────────────────────────────────────────
const variants = {
  enter: (dir: number) => ({ x: dir > 0 ? 80 : -80, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? -80 : 80, opacity: 0 }),
};

function FlipbookViewer({
  items, isAdmin, onToggleMedia,
}: {
  items: AnyMedia[];
  isAdmin: boolean;
  onToggleMedia?: (id: string, status: 'Draft' | 'Published') => void;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);

  useEffect(() => { setIndex(0); setDirection(0); }, [items]);

  if (items.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-muted/20 min-h-[400px]">
        <ImageIcon size={40} className="text-muted-foreground/40" />
        <p className="text-muted-foreground text-sm">No media in this folder.</p>
      </div>
    );
  }

  const current = items[index];
  const isDraft = isAdmin && getStatus(current) !== 'Published';

  const go = (dir: number) => {
    setDirection(dir);
    setIndex(i => (i + dir + items.length) % items.length);
  };

  return (
    <div className="flex-1 flex flex-col gap-4 min-w-0">
      {/* Main viewer */}
      <div className="relative rounded-2xl overflow-hidden bg-muted/30 border border-border flex items-center justify-center"
        style={{ minHeight: '420px' }}>

        {/* Draft badge */}
        {isDraft && (
          <div className="absolute top-3 left-3 z-20 flex items-center gap-1 bg-background/90 text-foreground text-xs font-semibold px-2 py-1 rounded-full border shadow-sm">
            <EyeOff size={11} /> Draft
          </div>
        )}

        {/* Admin publish toggle */}
        {isAdmin && onToggleMedia && (
          <button
            className={`absolute top-3 right-3 z-20 text-xs px-2.5 py-1 rounded-full font-semibold border shadow-sm transition-colors ${
              getStatus(current) === 'Published'
                ? 'bg-green-100 text-green-700 border-green-300 hover:bg-green-200'
                : 'bg-background/90 text-muted-foreground border-border hover:bg-muted'
            }`}
            onClick={() => onToggleMedia(current.id, getStatus(current) === 'Published' ? 'Draft' : 'Published')}
          >
            {getStatus(current) === 'Published' ? '✓ Live' : '○ Draft'}
          </button>
        )}

        {/* Nav arrows */}
        {items.length > 1 && (
          <>
            <button
              onClick={() => go(-1)}
              className="absolute left-3 z-10 bg-background/80 hover:bg-background text-foreground rounded-full p-2 shadow-md border border-border transition-all hover:scale-105"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={() => go(1)}
              className="absolute right-3 z-10 bg-background/80 hover:bg-background text-foreground rounded-full p-2 shadow-md border border-border transition-all hover:scale-105"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        {/* Animated media */}
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={current.id}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.28, ease: 'easeInOut' }}
            className="w-full h-full flex items-center justify-center p-4"
            style={{ minHeight: '380px' }}
          >
            {current.mediaType === 'Image' && current.mediaUrl ? (
              <img
                src={current.mediaUrl}
                alt={current.title}
                className={`max-w-full max-h-[60vh] object-contain rounded-xl shadow-lg ${isDraft ? 'opacity-70' : ''}`}
              />
            ) : current.mediaType === 'Video' && current.mediaUrl ? (
              <video
                src={current.mediaUrl}
                controls
                className={`max-w-full max-h-[60vh] rounded-xl shadow-lg ${isDraft ? 'opacity-70' : ''}`}
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-muted-foreground">
                {current.mediaType === 'Video' ? <Play size={40} /> : <ImageIcon size={40} />}
                <p className="text-sm">No media URL</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Page counter */}
        {items.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 bg-background/80 backdrop-blur-sm text-foreground text-xs font-semibold px-3 py-1 rounded-full border border-border shadow-sm">
            {index + 1} / {items.length}
          </div>
        )}
      </div>

      {/* Caption & title */}
      <div className="text-center space-y-0.5 px-2">
        <p className="font-semibold text-foreground">{current.title ?? 'Untitled'}</p>
        {current.caption && <p className="text-sm text-muted-foreground">{current.caption}</p>}
      </div>

      {/* Thumbnail strip */}
      {items.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 justify-center flex-wrap">
          {items.map((item, i) => (
            <button
              key={item.id}
              onClick={() => { setDirection(i > index ? 1 : -1); setIndex(i); }}
              className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                i === index ? 'border-primary scale-105 shadow-md' : 'border-transparent hover:border-border opacity-70 hover:opacity-100'
              }`}
            >
              {item.mediaType === 'Image' && item.mediaUrl
                ? <img src={item.mediaUrl} alt="" className="w-full h-full object-cover" />
                : <div className="w-full h-full bg-muted flex items-center justify-center">
                    <Play size={14} className="text-muted-foreground" />
                  </div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function MediaPage() {
  const { user, isLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [folders, setFolders] = useState<AnyFolder[]>([]);
  const [unfolderedMedia, setUnfolderedMedia] = useState<AnyMedia[]>([]);
  const [allEvents, setAllEvents] = useState<{ id: string; eventTitle?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all'>('all');
  const [editingFolder, setEditingFolder] = useState<AnyFolder | null | 'new'>(null);

  const load = useCallback(() => {
    if (isLoading) return;
    setLoading(true);
    const fetch = isAdmin
      ? adminGetMediaGallery({}).then(r => { setAllEvents(r.allEvents); return r; })
      : getMediaGallery({}).then(r => ({ ...r, allEvents: [] }));
    fetch
      .then(r => {
        setFolders(r.folders as AnyFolder[]);
        setUnfolderedMedia(r.unfolderedMedia as AnyMedia[]);
      })
      .finally(() => setLoading(false));
  }, [isLoading, isAdmin]);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/media' }).catch(() => {});
    load();
  }, [load]);

  const handleToggleMedia = async (id: string, status: 'Draft' | 'Published') => {
    try {
      await adminToggleStatus({ id, type: 'media', status });
      toast.success(status === 'Published' ? 'Media published!' : 'Media set to draft');
      load();
    } catch { toast.error('Failed to update status'); }
  };

  const handleToggleFolder = async (id: string, status: 'Draft' | 'Published') => {
    try {
      await adminToggleStatus({ id, type: 'folder', status });
      toast.success(status === 'Published' ? 'Folder published!' : 'Folder set to draft');
      load();
    } catch { toast.error('Failed to update status'); }
  };

  // Compute items for current selection
  const currentItems: AnyMedia[] = selectedFolderId === 'all'
    ? [...folders.flatMap(f => f.media), ...unfolderedMedia]
    : (folders.find(f => f.id === selectedFolderId)?.media ?? []);

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-1">Gallery</h1>
        <p className="text-muted-foreground text-sm">
          {isAdmin
            ? `Admin view · ${folders.length} folder${folders.length !== 1 ? 's' : ''} (drafts visible)`
            : 'Photos and videos from our Bengali community events and celebrations.'}
        </p>
      </div>

      {loading ? (
        <div className="flex gap-6">
          <div className="w-64 space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
          <Skeleton className="flex-1 h-[500px] rounded-2xl" />
        </div>
      ) : (
        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Left: Folder sidebar */}
          <FolderSidebar
            folders={folders}
            selectedId={selectedFolderId}
            onSelect={setSelectedFolderId}
            isAdmin={isAdmin}
            onToggleFolder={isAdmin ? handleToggleFolder : undefined}
            onEditFolder={isAdmin ? f => setEditingFolder(f) : undefined}
            onNewFolder={isAdmin ? () => setEditingFolder('new') : undefined}
          />

          {/* Center: Flipbook */}
          <FlipbookViewer
            items={currentItems}
            isAdmin={isAdmin}
            onToggleMedia={isAdmin ? handleToggleMedia : undefined}
          />
        </div>
      )}

      {/* Folder create/edit modal */}
      {editingFolder !== null && (
        <FolderFormModal
          initial={editingFolder === 'new' ? undefined : editingFolder}
          events={allEvents}
          onClose={() => setEditingFolder(null)}
          onSaved={() => { setEditingFolder(null); load(); }}
        />
      )}
    </div>
  );
}
