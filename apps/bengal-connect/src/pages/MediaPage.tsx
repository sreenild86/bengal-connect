import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getMediaGallery, adminGetMediaGallery, adminToggleStatus, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetMediaGalleryOutputType, AdminGetMediaGalleryOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Play, Image as ImageIcon, EyeOff, FolderOpen, ChevronDown, ChevronRight, Globe, CalendarDays, FolderPlus } from 'lucide-react';
import { format } from 'date-fns';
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

function MediaGrid({
  items,
  isAdmin,
  onSelect,
  onToggleStatus,
}: {
  items: AnyMedia[];
  isAdmin: boolean;
  onSelect: (item: AnyMedia) => void;
  onToggleStatus?: (id: string, newStatus: 'Draft' | 'Published') => void;
}) {
  if (items.length === 0)
    return <p className="text-sm text-muted-foreground py-6 text-center">No media in this folder yet.</p>;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {items.map(item => {
        const isDraft = isAdmin && getStatus(item) !== 'Published';
        return (
          <div key={item.id} className="relative group">
            <button
              onClick={() => onSelect(item)}
              className={`w-full aspect-square rounded-xl overflow-hidden bg-muted shadow hover:shadow-md transition-shadow focus:outline-none ${isDraft ? 'ring-2 ring-dashed ring-border' : ''}`}
            >
              {item.mediaType === 'Image' && item.mediaUrl ? (
                <img src={item.mediaUrl} alt={item.title} className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${isDraft ? 'opacity-60' : ''}`} />
              ) : item.mediaType === 'Video' && item.mediaUrl ? (
                <div className={`w-full h-full bg-primary/10 flex items-center justify-center ${isDraft ? 'opacity-60' : ''}`}>
                  <Play size={28} className="text-primary" />
                </div>
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center">
                  <ImageIcon size={24} className="text-muted-foreground" />
                </div>
              )}
              {isDraft && (
                <div className="absolute top-2 left-2 z-10">
                  <span className="flex items-center gap-1 bg-background/90 text-foreground text-xs font-semibold px-2 py-0.5 rounded-full border shadow-sm">
                    <EyeOff size={9} /> Draft
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-end p-2">
                <p className="text-white text-xs font-medium line-clamp-1">{item.title}</p>
              </div>
            </button>

            {isAdmin && onToggleStatus && (
              <button
                onClick={() => onToggleStatus(item.id, getStatus(item) === 'Published' ? 'Draft' : 'Published')}
                className={`absolute top-2 right-2 z-10 text-xs px-2 py-0.5 rounded-full font-semibold border shadow-sm transition-colors ${getStatus(item) === 'Published' ? 'bg-green-100 text-green-700 border-green-300 hover:bg-green-200' : 'bg-background/90 text-muted-foreground border-border hover:bg-muted'}`}
                title={getStatus(item) === 'Published' ? 'Click to unpublish' : 'Click to publish'}
              >
                {getStatus(item) === 'Published' ? '✓ Live' : '○ Draft'}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function FolderSection({
  folder,
  isAdmin,
  defaultOpen = false,
  onSelect,
  onToggleMediaStatus,
  onToggleFolderStatus,
  onEditFolder,
}: {
  folder: AnyFolder;
  isAdmin: boolean;
  defaultOpen?: boolean;
  onSelect: (item: AnyMedia) => void;
  onToggleMediaStatus?: (id: string, status: 'Draft' | 'Published') => void;
  onToggleFolderStatus?: (id: string, status: 'Draft' | 'Published') => void;
  onEditFolder?: (folder: AnyFolder) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const folderStatus = getStatus(folder as unknown as AnyMedia);
  const isDraft = isAdmin && folderStatus !== 'Published';
  const coverImg = folder.media.find(m => m.mediaType === 'Image' && m.mediaUrl)?.mediaUrl;

  return (
    <div className={`rounded-2xl border overflow-hidden ${isDraft ? 'border-dashed border-border opacity-90' : 'border-border'}`}>
      {/* Folder header */}
      <div
        className="flex items-center gap-3 p-4 cursor-pointer bg-card hover:bg-muted/40 transition-colors select-none"
        onClick={() => setOpen(o => !o)}
      >
        {/* Cover thumbnail */}
        <div className="w-14 h-14 rounded-lg overflow-hidden bg-muted shrink-0">
          {coverImg
            ? <img src={coverImg} alt={folder.folderName} className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center"><FolderOpen size={22} className="text-muted-foreground" /></div>
          }
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-foreground truncate">{folder.folderName ?? 'Untitled Folder'}</h3>
            {isAdmin && (
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${folderStatus === 'Published' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-muted text-muted-foreground border-border'}`}>
                {folderStatus === 'Published' ? '🌐 Published' : '🔒 Draft'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5 flex-wrap">
            {folder.eventTitle && <span className="flex items-center gap-1"><CalendarDays size={11} />{folder.eventTitle}</span>}
            {folder.description && <span className="truncate max-w-[200px]">{folder.description}</span>}
            <span className="shrink-0">{folder.media.length} item{folder.media.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
          {isAdmin && onToggleFolderStatus && (
            <Button
              size="sm"
              variant={folderStatus === 'Published' ? 'outline' : 'default'}
              className="text-xs h-7 px-3"
              onClick={() => onToggleFolderStatus(folder.id, folderStatus === 'Published' ? 'Draft' : 'Published')}
            >
              {folderStatus === 'Published' ? 'Unpublish' : <><Globe size={12} className="mr-1" />Publish</>}
            </Button>
          )}
          {isAdmin && onEditFolder && (
            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => onEditFolder(folder)}>Edit</Button>
          )}
          <div className="text-muted-foreground ml-1">
            {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
          </div>
        </div>
      </div>

      {/* Media grid inside folder */}
      {open && (
        <div className="p-4 border-t border-border bg-muted/20">
          <MediaGrid
            items={folder.media}
            isAdmin={isAdmin}
            onSelect={onSelect}
            onToggleStatus={onToggleMediaStatus}
          />
        </div>
      )}
    </div>
  );
}

export default function MediaPage() {
  const { user, isLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [folders, setFolders] = useState<AnyFolder[]>([]);
  const [unfolderedMedia, setUnfolderedMedia] = useState<AnyMedia[]>([]);
  const [allEvents, setAllEvents] = useState<{ id: string; eventTitle?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AnyMedia | null>(null);
  const [editingFolder, setEditingFolder] = useState<AnyFolder | null | 'new'>(null);

  const load = useCallback(() => {
    if (isLoading) return;
    setLoading(true);
    const fetch = isAdmin
      ? adminGetMediaGallery({}).then(r => { setAllEvents(r.allEvents); return r; })
      : getMediaGallery({}).then(r => ({ ...r, allEvents: [] }));
    fetch
      .then(r => { setFolders(r.folders as AnyFolder[]); setUnfolderedMedia(r.unfolderedMedia as AnyMedia[]); })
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

  const totalItems = folders.reduce((acc, f) => acc + f.media.length, 0) + unfolderedMedia.length;

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-1">Gallery</h1>
          <p className="text-muted-foreground text-sm">
            {isAdmin
              ? `Admin view · ${folders.length} folder${folders.length !== 1 ? 's' : ''} · ${totalItems} items total (drafts visible)`
              : 'Photos and videos from our Bengali community events and celebrations.'}
          </p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setEditingFolder('new')} className="shrink-0">
            <FolderPlus size={15} className="mr-1.5" /> New Folder
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Folders */}
          {folders.map((folder, i) => (
            <FolderSection
              key={folder.id}
              folder={folder}
              isAdmin={isAdmin}
              defaultOpen={i === 0}
              onSelect={setSelected}
              onToggleMediaStatus={isAdmin ? handleToggleMedia : undefined}
              onToggleFolderStatus={isAdmin ? handleToggleFolder : undefined}
              onEditFolder={isAdmin ? (f => setEditingFolder(f)) : undefined}
            />
          ))}

          {/* Unfoldered media */}
          {unfolderedMedia.length > 0 && (
            <div className="rounded-2xl border border-dashed border-border overflow-hidden">
              <div className="flex items-center gap-3 p-4 bg-muted/30">
                <div className="w-14 h-14 rounded-lg bg-muted flex items-center justify-center shrink-0">
                  <ImageIcon size={22} className="text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Unorganised</h3>
                  <p className="text-xs text-muted-foreground">{unfolderedMedia.length} item{unfolderedMedia.length !== 1 ? 's' : ''} not assigned to a folder</p>
                </div>
              </div>
              <div className="p-4 border-t border-border bg-muted/10">
                <MediaGrid items={unfolderedMedia} isAdmin={isAdmin} onSelect={setSelected} onToggleStatus={isAdmin ? handleToggleMedia : undefined} />
              </div>
            </div>
          )}

          {folders.length === 0 && unfolderedMedia.length === 0 && (
            <div className="text-center py-24 text-muted-foreground">
              <FolderOpen size={40} className="mx-auto mb-3 opacity-40" />
              <p className="text-base">No media published yet.</p>
              {isAdmin && <p className="text-sm mt-1">Create a folder and upload media from the Admin panel.</p>}
            </div>
          )}
        </div>
      )}

      {/* Media preview dialog */}
      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              {selected?.title}
              {isAdmin && getStatus(selected as AnyMedia) !== 'Published' && (
                <Badge variant="secondary" className="text-xs flex items-center gap-1">
                  <EyeOff size={10} /> Draft — not public
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          {selected?.mediaType === 'Image' && selected.mediaUrl && (
            <img src={selected.mediaUrl} alt={selected.title} className="w-full rounded-xl max-h-[60vh] object-contain" />
          )}
          {selected?.mediaType === 'Video' && selected.mediaUrl && (
            <video src={selected.mediaUrl} controls className="w-full rounded-xl max-h-[60vh]" />
          )}
          {!selected?.mediaUrl && (
            <div className="flex flex-col items-center justify-center h-40 bg-muted rounded-xl gap-2 text-muted-foreground">
              <ImageIcon size={32} /><p className="text-sm">No media URL set</p>
            </div>
          )}
          <div className="space-y-1">
            {selected?.caption && <p className="text-sm text-muted-foreground">{selected.caption}</p>}
            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              {selected?.uploadedAt && <span>{format(new Date(selected.uploadedAt), 'MMMM d, yyyy')}</span>}
              {isAdmin && (
                <span className={`px-2 py-0.5 rounded-full font-medium border ${getStatus(selected as AnyMedia) === 'Published' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-muted text-muted-foreground border-border'}`}>
                  {getStatus(selected as AnyMedia) ?? 'Draft'}
                </span>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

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
