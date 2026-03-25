import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import {
  getMediaGallery, adminGetMediaGallery, adminToggleStatus,
  adminSaveFolder, trackTelemetry,
} from 'zite-endpoints-sdk';
import type { GetMediaGalleryOutputType, AdminGetMediaGalleryOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft, ChevronRight, FolderOpen, Image as ImageIcon,
  Play, FolderPlus, EyeOff, Globe, CalendarDays, Layers,
  Pencil, Check, X,
} from 'lucide-react';
import { toast } from 'sonner';
import FolderFormModal from '@/components/media/FolderFormModal';

type GalleryFolder = GetMediaGalleryOutputType['folders'][0];
type GalleryMedia  = GetMediaGalleryOutputType['unfolderedMedia'][0];
type AdminFolder   = AdminGetMediaGalleryOutputType['folders'][0];
type AdminMedia    = AdminGetMediaGalleryOutputType['unfolderedMedia'][0];
type AnyFolder = GalleryFolder | AdminFolder;
type AnyMedia  = GalleryMedia  | AdminMedia;

function getStatus(item: AnyMedia | AnyFolder): string | undefined {
  return (item as AdminMedia)?.status;
}

// ── Mobile Folder Tabs ────────────────────────────────────────────────────────
function FolderTabs({
  folders, selectedId, onSelect,
}: { folders: AnyFolder[]; selectedId: string | 'all'; onSelect: (id: string | 'all') => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4">
      <button
        onClick={() => onSelect('all')}
        className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
          selectedId === 'all'
            ? 'bg-primary text-primary-foreground border-primary'
            : 'border-border text-muted-foreground hover:bg-muted'
        }`}
      >
        <Layers size={12} /> All
      </button>
      {folders.map(f => (
        <button
          key={f.id}
          onClick={() => onSelect(f.id)}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
            selectedId === f.id
              ? 'bg-primary text-primary-foreground border-primary'
              : 'border-border text-muted-foreground hover:bg-muted'
          }`}
        >
          {f.folderName ?? 'Untitled'}
        </button>
      ))}
    </div>
  );
}

// ── Desktop Folder Sidebar ────────────────────────────────────────────────────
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
    <aside className="hidden md:flex w-64 lg:w-72 shrink-0 flex-col gap-1 sticky top-20 self-start max-h-[calc(100vh-6rem)] overflow-y-auto">
      {isAdmin && (
        <Button size="sm" variant="outline" className="mb-2 w-full" onClick={onNewFolder}>
          <FolderPlus size={14} className="mr-1.5" /> New Folder
        </Button>
      )}
      {/* All */}
      <button
        onClick={() => onSelect('all')}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors w-full ${
          selectedId === 'all' ? 'bg-primary text-primary-foreground shadow-sm' : 'hover:bg-muted text-foreground'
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
        const active   = selectedId === folder.id;
        const isDraft  = isAdmin && getStatus(folder as unknown as AnyMedia) !== 'Published';
        const cover    = folder.media.find(m => m.mediaType === 'Image' && m.mediaUrl)?.mediaUrl;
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
                  : <div className="w-full h-full flex items-center justify-center"><FolderOpen size={15} className="text-muted-foreground" /></div>}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm truncate">{folder.folderName ?? 'Untitled'}</p>
                <p className={`text-xs truncate ${active ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                  {folder.eventTitle ?? `${folder.media.length} item${folder.media.length !== 1 ? 's' : ''}`}
                </p>
              </div>
              {isDraft && <EyeOff size={11} className="shrink-0 opacity-60" />}
            </button>

            {isAdmin && (
              <div className="absolute right-1 top-1/2 -translate-y-1/2 hidden group-hover/folder:flex items-center gap-1 bg-background/95 rounded-lg px-1 py-0.5 shadow border border-border z-10">
                <button
                  className="text-xs px-1.5 py-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  onClick={e => { e.stopPropagation(); onEditFolder?.(folder); }}
                >Edit</button>
                <button
                  className={`text-xs px-1.5 py-0.5 rounded ${getStatus(folder as unknown as AnyMedia) === 'Published' ? 'text-primary' : 'text-muted-foreground'}`}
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

// ── Section 1 · Event Info ────────────────────────────────────────────────────
function EventInfoSection({
  folder, isAdmin, onSaved,
}: {
  folder: AnyFolder | null;
  isAdmin: boolean;
  onSaved: () => void;
}) {
  const [editing, setEditing]     = useState(false);
  const [name, setName]           = useState('');
  const [desc, setDesc]           = useState('');
  const [saving, setSaving]       = useState(false);

  useEffect(() => {
    setEditing(false);
    setName(folder?.folderName ?? '');
    setDesc(folder?.description ?? '');
  }, [folder?.id]);

  const handleSave = async () => {
    if (!folder) return;
    setSaving(true);
    try {
      await adminSaveFolder({
        id: folder.id,
        folderName: name || (folder.folderName ?? 'Untitled'),
        description: desc || undefined,
        eventId: (folder as AdminFolder).eventId || undefined,
        status: (getStatus(folder as unknown as AnyMedia) as 'Draft' | 'Published') ?? 'Draft',
      });
      toast.success('Event info updated!');
      setEditing(false);
      onSaved();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const handleCancel = () => {
    setName(folder?.folderName ?? '');
    setDesc(folder?.description ?? '');
    setEditing(false);
  };

  // "All Folders" selected
  if (!folder) {
    return (
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          <Layers size={18} className="text-primary" /> All Event Albums
        </h2>
        <p className="text-sm text-muted-foreground">
          Browse photos and videos from all Bengali community events and celebrations.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {editing ? (
            <Input
              value={name}
              onChange={e => setName(e.target.value)}
              className="text-lg font-bold h-9 mb-1"
              placeholder="Album / Event name"
            />
          ) : (
            <h2 className="text-xl font-bold text-foreground leading-tight">{folder.folderName ?? 'Untitled'}</h2>
          )}
          {folder.eventTitle && (
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
              <CalendarDays size={11} /> {folder.eventTitle}
            </p>
          )}
          {isAdmin && (
            <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border mt-1 font-medium ${
              getStatus(folder as unknown as AnyMedia) === 'Published'
                ? 'bg-primary/10 text-primary border-primary/20'
                : 'bg-muted text-muted-foreground border-border'
            }`}>
              {getStatus(folder as unknown as AnyMedia) === 'Published' ? <><Globe size={10} /> Published</> : <><EyeOff size={10} /> Draft</>}
            </span>
          )}
        </div>

        {/* Admin edit controls */}
        {isAdmin && !editing && (
          <button
            onClick={() => setEditing(true)}
            className="shrink-0 flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground border border-border rounded-lg px-2 py-1 hover:bg-muted transition-colors"
          >
            <Pencil size={12} /> Edit
          </button>
        )}
        {isAdmin && editing && (
          <div className="flex gap-1 shrink-0">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Check size={12} /> {saving ? 'Saving…' : 'Save'}
            </button>
            <button
              onClick={handleCancel}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground"
            >
              <X size={12} /> Cancel
            </button>
          </div>
        )}
      </div>

      {/* Description */}
      {editing ? (
        <Textarea
          value={desc}
          onChange={e => setDesc(e.target.value)}
          rows={3}
          placeholder="Write something about this event album…"
          className="text-sm resize-none"
        />
      ) : folder.description ? (
        <p className="text-sm text-muted-foreground leading-relaxed">{folder.description}</p>
      ) : isAdmin ? (
        <p className="text-xs text-muted-foreground italic">No description yet. Click Edit to add one.</p>
      ) : null}
    </div>
  );
}

// ── Section 2 · Media Flipbook ────────────────────────────────────────────────
const flipVariants = {
  enter: (dir: number) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (dir: number) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
};

function MediaFlipbook({
  items, isAdmin, onToggleMedia,
}: {
  items: AnyMedia[];
  isAdmin: boolean;
  onToggleMedia?: (id: string, status: 'Draft' | 'Published') => void;
}) {
  const [index, setIndex]     = useState(0);
  const [direction, setDir]   = useState(0);

  useEffect(() => { setIndex(0); setDir(0); }, [items]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/20 flex flex-col items-center justify-center gap-3 py-16">
        <ImageIcon size={36} className="text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">No media in this album yet.</p>
      </div>
    );
  }

  const current = items[index];
  const isDraft = isAdmin && getStatus(current) !== 'Published';

  const go = (dir: number) => {
    setDir(dir);
    setIndex(i => (i + dir + items.length) % items.length);
  };

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      {/* Viewer */}
      <div className="relative bg-muted/30 flex items-center justify-center" style={{ minHeight: 280 }}>
        {/* Badges */}
        {isDraft && (
          <div className="absolute top-3 left-3 z-20 flex items-center gap-1 bg-background/90 text-foreground text-xs font-semibold px-2 py-1 rounded-full border shadow-sm">
            <EyeOff size={10} /> Draft
          </div>
        )}
        {isAdmin && onToggleMedia && (
          <button
            className={`absolute top-3 right-3 z-20 text-xs px-2.5 py-1 rounded-full font-semibold border shadow-sm transition-colors ${
              getStatus(current) === 'Published'
                ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20'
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
            <button onClick={() => go(-1)} className="absolute left-2 z-10 bg-background/80 hover:bg-background rounded-full p-2 shadow border border-border transition-all hover:scale-105">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => go(1)}  className="absolute right-2 z-10 bg-background/80 hover:bg-background rounded-full p-2 shadow border border-border transition-all hover:scale-105">
              <ChevronRight size={18} />
            </button>
          </>
        )}

        {/* Animated media */}
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={current.id}
            custom={direction}
            variants={flipVariants}
            initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="w-full flex items-center justify-center p-4"
            style={{ minHeight: 260 }}
          >
            {current.mediaType === 'Image' && current.mediaUrl ? (
              <img
                src={current.mediaUrl}
                alt={current.title}
                className={`max-w-full rounded-xl shadow-md object-contain ${isDraft ? 'opacity-60' : ''}`}
                style={{ maxHeight: '55vh' }}
              />
            ) : current.mediaType === 'Video' && current.mediaUrl ? (
              <video
                src={current.mediaUrl}
                controls
                className={`max-w-full rounded-xl shadow-md ${isDraft ? 'opacity-60' : ''}`}
                style={{ maxHeight: '55vh' }}
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground py-10">
                {current.mediaType === 'Video' ? <Play size={36} /> : <ImageIcon size={36} />}
                <p className="text-xs">No URL set</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Counter */}
        {items.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 bg-background/80 backdrop-blur-sm text-foreground text-xs font-semibold px-3 py-1 rounded-full border border-border shadow-sm">
            {index + 1} / {items.length}
          </div>
        )}
      </div>

      {/* Caption */}
      {(current.title || current.caption) && (
        <div className="px-5 py-3 border-t border-border text-center space-y-0.5">
          {current.title && <p className="font-semibold text-sm text-foreground">{current.title}</p>}
          {current.caption && <p className="text-xs text-muted-foreground">{current.caption}</p>}
        </div>
      )}

      {/* Thumbnail strip */}
      {items.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-4 pt-3 border-t border-border">
          {items.map((item, i) => (
            <button
              key={item.id}
              onClick={() => { setDir(i > index ? 1 : -1); setIndex(i); }}
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                i === index
                  ? 'border-primary scale-105 shadow-md'
                  : 'border-transparent opacity-60 hover:opacity-100 hover:border-border'
              }`}
            >
              {item.mediaType === 'Image' && item.mediaUrl
                ? <img src={item.mediaUrl} alt="" className="w-full h-full object-cover" />
                : <div className="w-full h-full bg-muted flex items-center justify-center"><Play size={12} className="text-muted-foreground" /></div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function MediaPage() {
  const { user, isLoading }  = useAuth();
  const isAdmin              = user?.role === 'Admin';

  const [folders, setFolders]                 = useState<AnyFolder[]>([]);
  const [unfolderedMedia, setUnfolderedMedia] = useState<AnyMedia[]>([]);
  const [allEvents, setAllEvents]             = useState<{ id: string; eventTitle?: string }[]>([]);
  const [loading, setLoading]                 = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string | 'all'>('all');
  const [editingFolder, setEditingFolder]     = useState<AnyFolder | null | 'new'>(null);

  const load = useCallback(() => {
    if (isLoading) return;
    setLoading(true);
    const req = isAdmin
      ? adminGetMediaGallery({}).then(r => { setAllEvents(r.allEvents); return r; })
      : getMediaGallery({}).then(r => ({ ...r, allEvents: [] }));
    req.then(r => {
      setFolders(r.folders as AnyFolder[]);
      setUnfolderedMedia(r.unfolderedMedia as AnyMedia[]);
    }).finally(() => setLoading(false));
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

  const selectedFolder = selectedFolderId === 'all'
    ? null
    : folders.find(f => f.id === selectedFolderId) ?? null;

  const currentItems: AnyMedia[] = selectedFolderId === 'all'
    ? [...folders.flatMap(f => f.media), ...unfolderedMedia]
    : (selectedFolder?.media ?? []);

  return (
    <div className="container mx-auto px-4 py-6 max-w-6xl">
      {/* Page header */}
      <div className="mb-5">
        <h1 className="text-3xl font-bold mb-1">Gallery</h1>
        <p className="text-muted-foreground text-sm">
          {isAdmin
            ? `Admin view · ${folders.length} folder${folders.length !== 1 ? 's' : ''} · drafts visible`
            : 'Photos and videos from our Bengali community events.'}
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full rounded-xl md:hidden" />
          <div className="flex gap-6">
            <div className="hidden md:block w-64 space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
            <div className="flex-1 space-y-4">
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-[400px] rounded-2xl" />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile: folder tab strip */}
          <div className="md:hidden mb-4">
            <FolderTabs folders={folders} selectedId={selectedFolderId} onSelect={setSelectedFolderId} />
            {isAdmin && (
              <Button size="sm" variant="outline" className="mt-2 w-full" onClick={() => setEditingFolder('new')}>
                <FolderPlus size={14} className="mr-1.5" /> New Folder
              </Button>
            )}
          </div>

          <div className="flex flex-col md:flex-row gap-6 items-start">
            {/* Desktop sidebar */}
            <FolderSidebar
              folders={folders}
              selectedId={selectedFolderId}
              onSelect={setSelectedFolderId}
              isAdmin={isAdmin}
              onToggleFolder={isAdmin ? handleToggleFolder : undefined}
              onEditFolder={isAdmin ? f => setEditingFolder(f) : undefined}
              onNewFolder={isAdmin ? () => setEditingFolder('new') : undefined}
            />

            {/* Central panel: two sections */}
            <div className="flex-1 min-w-0 flex flex-col gap-4">
              {/* Section 1 — Event Info (text) */}
              <EventInfoSection
                folder={selectedFolder}
                isAdmin={isAdmin}
                onSaved={load}
              />

              {/* Section 2 — Media Flipbook */}
              <MediaFlipbook
                items={currentItems}
                isAdmin={isAdmin}
                onToggleMedia={isAdmin ? handleToggleMedia : undefined}
              />
            </div>
          </div>
        </>
      )}

      {/* Folder modal */}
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
