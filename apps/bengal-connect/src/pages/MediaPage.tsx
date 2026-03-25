import { useEffect, useState, useCallback } from 'react';
import { useAuth } from 'zite-auth-sdk';
import {
  getMediaGallery, adminGetMediaGallery, adminToggleStatus,
  trackTelemetry, getMyProfile, memberSaveFolder, adminSaveFolder,
} from 'zite-endpoints-sdk';
import type { GetMediaGalleryOutputType } from 'zite-endpoints-sdk';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { FolderPlus, Upload, ChevronDown, Globe, EyeOff, Layers, Info } from 'lucide-react';
import { toast } from 'sonner';
import MediaGrid from '@/components/media/MediaGrid';
import MemberUploadModal from '@/components/media/MemberUploadModal';
import FolderFormModal from '@/components/media/FolderFormModal';

type Folder = GetMediaGalleryOutputType['folders'][0] & { status?: string; eventId?: string };
type MediaItem = GetMediaGalleryOutputType['unfolderedMedia'][0] & { status?: string };

// ── Create Folder Dialog (member) ─────────────────────────────────────────────
function CreateFolderDialog({ isAdmin, onClose, onSaved }: {
  isAdmin: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (isAdmin) {
        const res = await adminSaveFolder({ folderName: name.trim(), description: desc.trim() || undefined, status: 'Published' });
        onSaved(res.id);
      } else {
        const res = await memberSaveFolder({ folderName: name.trim(), description: desc.trim() || undefined });
        onSaved(res.id);
      }
      toast.success('Folder created! 📁');
    } catch {
      toast.error('Failed to create folder');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm w-full mx-4">
        <DialogHeader>
          <DialogTitle>Create New Folder</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 mt-1">
          <div>
            <Label>Folder Name *</Label>
            <Input required autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. Durga Puja 2025" />
          </div>
          <div>
            <Label>Description <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
            <Textarea rows={2} value={desc} onChange={e => setDesc(e.target.value)}
              placeholder="What is this album about?" className="resize-none" />
          </div>
          <p className="text-xs text-muted-foreground flex items-start gap-1.5">
            <Info size={12} className="mt-0.5 shrink-0" />
            Your folder will be published and visible to all members immediately.
          </p>
          <div className="flex gap-2">
            <Button type="submit" disabled={!name.trim() || saving} className="flex-1">
              {saving ? 'Creating…' : 'Create Folder'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function MediaPage() {
  const { user, isLoading: authLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  const [folders, setFolders] = useState<Folder[]>([]);
  const [unfolderedMedia, setUnfolderedMedia] = useState<MediaItem[]>([]);
  const [allEvents, setAllEvents] = useState<{ id: string; eventTitle?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [canUpload, setCanUpload] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);

  // Check if member is approved (for upload permissions)
  useEffect(() => {
    if (authLoading || !user) return;
    if (isAdmin) { setCanUpload(true); return; }
    getMyProfile({}).then(p => {
      if (p.status === 'Approved') setCanUpload(true);
    }).catch(() => {});
  }, [user, authLoading, isAdmin]);

  const load = useCallback(() => {
    if (authLoading) return;
    setLoading(true);
    const req = isAdmin
      ? adminGetMediaGallery({}).then(r => { setAllEvents(r.allEvents); return r; })
      : getMediaGallery({}).then(r => ({ ...r, allEvents: [] }));
    req.then(r => {
      setFolders(r.folders as Folder[]);
      setUnfolderedMedia(r.unfolderedMedia as MediaItem[]);
    }).finally(() => setLoading(false));
  }, [authLoading, isAdmin]);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/media' }).catch(() => {});
    load();
  }, [load]);

  const handleToggleMedia = async (id: string, status: 'Draft' | 'Published') => {
    try {
      await adminToggleStatus({ id, type: 'media', status });
      toast.success(status === 'Published' ? 'Media published!' : 'Set to draft');
      load();
    } catch { toast.error('Failed to update status'); }
  };

  const selectedFolder = selectedFolderId === 'all'
    ? null
    : folders.find(f => f.id === selectedFolderId) ?? null;

  const currentItems: MediaItem[] = selectedFolderId === 'all'
    ? [...folders.flatMap(f => f.media as MediaItem[]), ...unfolderedMedia]
    : ((selectedFolder?.media ?? []) as MediaItem[]);

  const totalItems = folders.reduce((a, f) => a + f.media.length, 0) + unfolderedMedia.length;

  const folderForUpload = selectedFolder
    ? { id: selectedFolder.id, folderName: selectedFolder.folderName }
    : undefined;

  return (
    <div className="container mx-auto px-3 sm:px-4 py-6 max-w-6xl">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Gallery</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {isAdmin
              ? `Admin view · ${folders.length} folder${folders.length !== 1 ? 's' : ''}`
              : 'Community photos & videos'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canUpload && (
            <Button size="sm" variant="outline" onClick={() => setShowCreateFolder(true)}>
              <FolderPlus size={14} className="mr-1.5" /> New Folder
            </Button>
          )}
          {canUpload && (
            <Button size="sm" onClick={() => setShowUpload(true)}>
              <Upload size={14} className="mr-1.5" /> Upload
            </Button>
          )}
          {!user && !authLoading && (
            <p className="text-xs text-muted-foreground">
              <span className="text-primary font-medium">Log in</span> to upload
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-11 rounded-xl" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
            {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* ── Folder dropdown ── */}
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <Select value={selectedFolderId} onValueChange={setSelectedFolderId}>
              <SelectTrigger className="w-full sm:w-72 h-11 text-sm font-medium">
                <div className="flex items-center gap-2">
                  <Layers size={14} className="text-muted-foreground shrink-0" />
                  <SelectValue />
                </div>
                <ChevronDown size={14} className="ml-auto shrink-0 text-muted-foreground" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">
                  <span className="flex items-center gap-2">
                    <Layers size={13} /> All Folders
                    <span className="text-muted-foreground text-xs ml-1">({totalItems} items)</span>
                  </span>
                </SelectItem>
                {folders.map(f => {
                  const isDraft = isAdmin && (f as { status?: string }).status !== 'Published';
                  return (
                    <SelectItem key={f.id} value={f.id}>
                      <span className="flex items-center gap-2">
                        {isDraft ? <EyeOff size={13} className="text-muted-foreground" /> : <span>📁</span>}
                        {f.folderName ?? 'Untitled'}
                        <span className="text-muted-foreground text-xs ml-1">({f.media.length})</span>
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>

            {/* Folder info badges */}
            {selectedFolder && (
              <div className="flex items-center gap-2 flex-wrap">
                {isAdmin && (
                  <Badge variant={((selectedFolder as { status?: string }).status === 'Published') ? 'default' : 'secondary'}
                    className="text-xs cursor-pointer gap-1"
                    onClick={() => setEditingFolder(selectedFolder)}>
                    {(selectedFolder as { status?: string }).status === 'Published'
                      ? <><Globe size={10} /> Published</>
                      : <><EyeOff size={10} /> Draft</>}
                  </Badge>
                )}
                {isAdmin && (
                  <button onClick={() => setEditingFolder(selectedFolder)}
                    className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2">
                    Edit folder
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ── Folder description ── */}
          {selectedFolder?.description && (
            <div className="rounded-xl border border-border bg-muted/40 px-4 py-3">
              <p className="text-sm text-muted-foreground leading-relaxed">{selectedFolder.description}</p>
              {selectedFolder.eventTitle && (
                <p className="text-xs text-primary mt-1 font-medium">📅 {selectedFolder.eventTitle}</p>
              )}
            </div>
          )}

          {/* ── Media grid + lightbox ── */}
          <MediaGrid
            items={currentItems}
            isAdmin={isAdmin}
            onToggleMedia={isAdmin ? handleToggleMedia : undefined}
          />
        </div>
      )}

      {/* ── Modals ── */}
      {showCreateFolder && (
        <CreateFolderDialog
          isAdmin={isAdmin}
          onClose={() => setShowCreateFolder(false)}
          onSaved={(id) => { setShowCreateFolder(false); load(); setSelectedFolderId(id); }}
        />
      )}

      {showUpload && (
        <MemberUploadModal
          folders={folders.map(f => ({ id: f.id, folderName: f.folderName }))}
          defaultFolderId={folderForUpload?.id}
          isAdmin={isAdmin}
          onClose={() => setShowUpload(false)}
          onSaved={() => { setShowUpload(false); load(); }}
        />
      )}

      {editingFolder && (
        <FolderFormModal
          initial={editingFolder as { id: string; folderName?: string; description?: string; eventId?: string; status?: string }}
          events={allEvents}
          onClose={() => setEditingFolder(null)}
          onSaved={() => { setEditingFolder(null); load(); }}
        />
      )}
    </div>
  );
}
