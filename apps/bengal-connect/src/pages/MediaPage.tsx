import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import {
  getMediaGallery, adminGetMediaGallery, adminToggleStatus,
  getMyProfile, memberSaveFolder, adminSaveFolder,
  adminDeleteMedia, adminDeleteFolder,
  getPendingMedia, approveMedia,
} from 'zitejs/api';
import type { GetMediaGalleryOutputType, GetPendingMediaOutputType } from 'zitejs/api';
import { Skeleton } from '@project/components/ui/skeleton';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@project/components/ui/dialog';
import { Badge } from '@project/components/ui/badge';
import { FolderPlus, Upload, Globe, EyeOff, Layers, Info, Loader2, ChevronDown, Check, Trash2, Heart, ShieldCheck, X as XIcon, Camera } from 'lucide-react';
import { toast } from 'sonner';
import { Link } from 'react-router-dom';
import MediaGrid from '@/components/media/MediaGrid';
import MemberUploadModal from '@/components/media/MemberUploadModal';
import FolderFormModal from '@/components/media/FolderFormModal';

type Folder = GetMediaGalleryOutputType['folders'][0] & { status?: string; eventId?: string; votingEnabled?: boolean };
type MediaItem = GetMediaGalleryOutputType['unfolderedMedia'][0] & { status?: string; folderId?: string };

function sortByDate(items: MediaItem[]): MediaItem[] {
  return [...items].sort((a, b) => {
    const ta = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
    const tb = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
    return tb - ta;
  });
}

function findLastUpdatedFolderId(folders: Folder[]): string {
  let latestTime = 0;
  let latestFolderId = '';
  for (const f of folders) {
    for (const m of f.media) {
      const t = m.uploadedAt ? new Date(m.uploadedAt).getTime() : 0;
      if (t > latestTime) { latestTime = t; latestFolderId = f.id; }
    }
  }
  return latestFolderId;
}

// ── Compact Folder Dropdown ────────────────────────────────────────────────────
function FolderDropdown({ folders, selected, isAdmin, onChange }: {
  folders: Folder[];
  selected: string;
  isAdmin: boolean;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const selectedFolder = folders.find(f => f.id === selected);
  const label = selected === 'all'
    ? 'All Folders'
    : selectedFolder?.folderName ?? 'Select folder…';

  const allCount = folders.reduce((s, f) => s + f.media.length, 0);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 h-9 px-3 rounded-lg border border-border bg-background text-sm font-medium hover:bg-muted/50 transition-colors min-w-48 max-w-72 w-full sm:w-auto"
      >
        <Layers size={13} className="text-muted-foreground shrink-0" />
        <span className="flex-1 text-left truncate">{label}</span>
        <ChevronDown size={13} className={`text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-50 bg-popover border border-border rounded-lg shadow-lg overflow-hidden min-w-48 max-h-72 overflow-y-auto">
          {/* All folders option */}
          <button
            type="button"
            onClick={() => { onChange('all'); setOpen(false); }}
            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-muted/60 transition-colors text-left"
          >
            <Layers size={11} className="text-muted-foreground shrink-0" />
            <span className="flex-1 truncate">All Folders</span>
            <span className="text-muted-foreground ml-2">{allCount}</span>
            {selected === 'all' && <Check size={11} className="text-primary shrink-0" />}
          </button>

          {folders.length > 0 && <div className="border-t border-border mx-2 my-0.5" />}

          {[...folders].sort((a, b) => {
            const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return tb - ta;
          }).map(f => {
            const isDraft = isAdmin && (f as { status?: string }).status !== 'Published';
            const isSelected = selected === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => { onChange(f.id); setOpen(false); }}
                className={`flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-muted/60 transition-colors text-left ${isSelected ? 'bg-muted/40' : ''}`}
              >
                {isDraft
                  ? <EyeOff size={11} className="text-muted-foreground shrink-0" />
                  : <span className="text-xs shrink-0">📁</span>}
                <span className="flex-1 truncate">{f.folderName ?? 'Untitled'}</span>
                {(f as Folder).votingEnabled && <Heart size={10} className="text-pink-500 shrink-0 fill-pink-500" />}
                <span className="text-muted-foreground ml-2">{f.media.length}</span>
                {isSelected && <Check size={11} className="text-primary shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Create Folder Dialog ───────────────────────────────────────────────────────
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
  const isAdmin = user?.role === 'Admin' || user?.role === 'Super Admin';

  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentItems, setCurrentItems] = useState<MediaItem[]>([]);
  const [allEvents, setAllEvents] = useState<{ id: string; eventTitle?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreMedia, setHasMoreMedia] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [canUpload, setCanUpload] = useState(false);

  const [showUpload, setShowUpload] = useState(false);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [deleteFolderDialog, setDeleteFolderDialog] = useState(false);
  const [deletingFolder, setDeletingFolder] = useState(false);

  // Pending approval state
  const [pendingMedia, setPendingMedia] = useState<GetPendingMediaOutputType['pendingMedia']>([]);
  const [canApprove, setCanApprove] = useState(false);
  const [showPendingPanel, setShowPendingPanel] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const offsetRef = useRef(0);
  const selectedFolderIdRef = useRef('');
  const initializedRef = useRef(false);

  useEffect(() => {
    if (authLoading || !user) return;
    if (isAdmin) { setCanUpload(true); return; }
    getMyProfile({}).then(p => {
      if (p.status === 'Approved') setCanUpload(true);
    }).catch(() => {});
  }, [user, authLoading, isAdmin]);

  // Load pending media for approvers
  const loadPending = useCallback(async () => {
    if (authLoading || !user) return;
    try {
      const res = await getPendingMedia({});
      setPendingMedia(res.pendingMedia);
      setCanApprove(res.canApprove);
    } catch { /* non-critical */ }
  }, [authLoading, user]);

  useEffect(() => { loadPending(); }, [loadPending]);

  const handleApprove = async (mediaId: string, action: 'approve' | 'reject') => {
    setApprovingId(mediaId);
    try {
      await approveMedia({ mediaId, action });
      toast.success(action === 'approve' ? 'Photo approved!' : 'Photo rejected');
      setPendingMedia(prev => prev.filter(m => m.id !== mediaId));
      if (action === 'approve') loadMedia(selectedFolderIdRef.current, 0, true);
    } catch { toast.error('Failed to process'); }
    finally { setApprovingId(null); }
  };

  const setFolder = (id: string) => {
    setSelectedFolderId(id);
    selectedFolderIdRef.current = id;
  };

  const loadMedia = useCallback(async (folderId: string, offset: number, replace: boolean) => {
    if (authLoading) return;
    if (replace) setLoading(true);
    else setLoadingMore(true);

    try {
      if (isAdmin) {
        const r = await adminGetMediaGallery({});
        setAllEvents(r.allEvents);
        const loadedFolders = r.folders as Folder[];
        setFolders(loadedFolders);

        // Auto-select last updated folder on first load
        if (!initializedRef.current) {
          initializedRef.current = true;
          const lastId = findLastUpdatedFolderId(loadedFolders);
          const defaultId = lastId || (loadedFolders[0]?.id ?? 'all');
          setFolder(defaultId);
          const folderItems = loadedFolders.find(f => f.id === defaultId)?.media as unknown as MediaItem[] ?? [];
          setCurrentItems(sortByDate(folderItems));
          return;
        }

        const filtered = folderId === 'all'
          ? [...r.folders.flatMap(f => f.media as unknown as MediaItem[]), ...r.unfolderedMedia as unknown as MediaItem[]]
          : (r.folders.find(f => f.id === folderId)?.media ?? []) as unknown as MediaItem[];
        setCurrentItems(sortByDate(filtered));
        setHasMoreMedia(false);
      } else {
        const r = await getMediaGallery({
          folderId: folderId === 'all' ? undefined : folderId,
          isLoggedIn: !!user,
        });
        const loadedFolders = r.folders as Folder[];
        if (replace) setFolders(loadedFolders);

        // Auto-select last updated folder on first load
        if (!initializedRef.current && replace) {
          initializedRef.current = true;
          const lastId = findLastUpdatedFolderId(loadedFolders);
          const defaultId = lastId || (loadedFolders[0]?.id ?? 'all');
          setFolder(defaultId);
          const folderItems = loadedFolders.find(f => f.id === defaultId)?.media as unknown as MediaItem[] ?? [];
          setCurrentItems(sortByDate(folderItems));
          return;
        }

        const items: MediaItem[] = [
          ...r.folders.flatMap(f => f.media as unknown as MediaItem[]),
          ...r.unfolderedMedia as unknown as MediaItem[],
        ];
        if (replace) setCurrentItems(sortByDate(items));
        else setCurrentItems(prev => sortByDate([...prev, ...items]));
        setHasMoreMedia(r.hasMoreMedia);
        offsetRef.current = offset + items.length;
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [authLoading, isAdmin]);

  useEffect(() => {
    loadMedia('all', 0, true);
  }, [loadMedia]);

  const handleFolderChange = (folderId: string) => {
    setFolder(folderId);
    offsetRef.current = 0;
    // Filter from already-loaded folder data when possible
    if (folderId === 'all') {
      const allItems = folders.flatMap(f => f.media as unknown as MediaItem[]);
      setCurrentItems(sortByDate(allItems));
    } else {
      const folderItems = folders.find(f => f.id === folderId)?.media as unknown as MediaItem[] ?? [];
      setCurrentItems(sortByDate(folderItems));
    }
  };

  const handleToggleMedia = async (id: string, status: 'Draft' | 'Published') => {
    try {
      await adminToggleStatus({ id, type: 'media', status });
      toast.success(status === 'Published' ? 'Media published!' : 'Set to draft');
      loadMedia(selectedFolderIdRef.current, 0, true);
    } catch { toast.error('Failed to update status'); }
  };

  const handleDeleteMedia = async (ids: string[]) => {
    try {
      await Promise.all(ids.map(id => adminDeleteMedia({ id })));
      toast.success(ids.length === 1 ? 'Item deleted' : `${ids.length} items deleted`);
      loadMedia(selectedFolderIdRef.current, 0, true);
    } catch { toast.error('Failed to delete media'); }
  };

  const handleDeleteFolder = async (withMedia: boolean) => {
    if (!selectedFolder) return;
    setDeletingFolder(true);
    try {
      await adminDeleteFolder({ id: selectedFolder.id, withMedia });
      toast.success(withMedia
        ? `Folder "${selectedFolder.folderName}" and all its media deleted`
        : `Folder "${selectedFolder.folderName}" deleted`);
      setDeleteFolderDialog(false);
      setFolder('all');
      initializedRef.current = false;
      loadMedia('all', 0, true);
    } catch { toast.error('Failed to delete folder'); }
    finally { setDeletingFolder(false); }
  };

  const selectedFolder = selectedFolderId === 'all' || selectedFolderId === ''
    ? null
    : folders.find(f => f.id === selectedFolderId) ?? null;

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
          <Skeleton className="h-9 w-52 rounded-lg" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
            {Array(8).fill(0).map((_, i) => <Skeleton key={i} className="aspect-square rounded-xl" />)}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* ── Pending Approval Banner ── */}
          {canApprove && pendingMedia.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/50 px-4 py-3">
              <button
                onClick={() => setShowPendingPanel(p => !p)}
                className="w-full flex items-center justify-between text-left"
              >
                <span className="flex items-center gap-2 text-sm font-medium text-amber-800">
                  <ShieldCheck size={16} />
                  {pendingMedia.length} photo{pendingMedia.length !== 1 ? 's' : ''} pending approval
                </span>
                <span className="text-xs text-amber-600 underline underline-offset-2">
                  {showPendingPanel ? 'Hide' : 'Review'}
                </span>
              </button>

              {showPendingPanel && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {pendingMedia.map(m => (
                    <div key={m.id} className="rounded-xl border border-amber-200 overflow-hidden bg-white">
                      {m.mediaUrl ? (
                        <img src={m.mediaUrl} alt={m.title ?? 'Photo'} className="w-full aspect-[4/3] object-cover" loading="lazy" />
                      ) : (
                        <div className="w-full aspect-[4/3] bg-muted flex items-center justify-center">
                          <Camera size={24} className="text-muted-foreground" />
                        </div>
                      )}
                      <div className="p-2.5 space-y-1.5">
                        <p className="text-sm font-medium truncate">{m.title ?? 'Untitled'}</p>
                        {m.uploadedBy && <p className="text-xs text-muted-foreground truncate">by {m.uploadedBy}</p>}
                        {m.folderName && <p className="text-xs text-amber-700 truncate">📁 {m.folderName}</p>}
                        <div className="flex gap-1.5 pt-1">
                          <button
                            onClick={() => handleApprove(m.id, 'approve')}
                            disabled={approvingId === m.id}
                            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                          >
                            <Check size={12} /> Approve
                          </button>
                          <button
                            onClick={() => handleApprove(m.id, 'reject')}
                            disabled={approvingId === m.id}
                            className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-medium hover:bg-red-200 transition-colors disabled:opacity-50"
                          >
                            <XIcon size={12} /> Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* ── Folder dropdown + actions ── */}
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <FolderDropdown
              folders={folders}
              selected={selectedFolderId || 'all'}
              isAdmin={isAdmin}
              onChange={handleFolderChange}
            />

            {selectedFolder && (
              <div className="flex items-center gap-2 flex-wrap">
                {isAdmin && (
                  <Badge
                    variant={((selectedFolder as { status?: string }).status === 'Published') ? 'default' : 'secondary'}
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
                {isAdmin && (
                  <button onClick={() => setDeleteFolderDialog(true)}
                    className="text-xs text-destructive hover:text-destructive/80 underline underline-offset-2 flex items-center gap-1">
                    <Trash2 size={11} /> Delete folder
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

          {/* ── Voting link ── */}
          {selectedFolder?.votingEnabled && (
            <Link to={`/photowalk-vote?folder=${selectedFolder.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pink-500/10 text-pink-600 text-xs font-medium hover:bg-pink-500/20 transition-colors">
              <Heart size={12} className="fill-pink-500" /> Voting Open — tap to vote
            </Link>
          )}

          {/* ── Media grid ── */}
          <MediaGrid
            items={currentItems}
            isAdmin={isAdmin}
            onToggleMedia={isAdmin ? handleToggleMedia : undefined}
            onDeleteMedia={isAdmin ? handleDeleteMedia : undefined}
          />

          {/* ── Load More ── */}
          {hasMoreMedia && !isAdmin && (
            <div className="pt-4 flex justify-center">
              <Button
                variant="outline"
                onClick={() => loadMedia(selectedFolderIdRef.current, offsetRef.current, false)}
                disabled={loadingMore}
                className="min-w-36"
              >
                {loadingMore
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading…</>
                  : 'Load More Photos'}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* ── Modals ── */}
      {showCreateFolder && (
        <CreateFolderDialog
          isAdmin={isAdmin}
          onClose={() => setShowCreateFolder(false)}
          onSaved={(id) => {
            setShowCreateFolder(false);
            initializedRef.current = false;
            loadMedia('all', 0, true);
            setFolder(id);
          }}
        />
      )}

      {showUpload && (
        <MemberUploadModal
          folders={folders.map(f => ({ id: f.id, folderName: f.folderName }))}
          defaultFolderId={folderForUpload?.id}
          isAdmin={isAdmin}
          onClose={() => setShowUpload(false)}
          onSaved={() => {
            setShowUpload(false);
            initializedRef.current = false;
            loadMedia('all', 0, true);
          }}
        />
      )}

      {editingFolder && (
        <FolderFormModal
          initial={editingFolder as { id: string; folderName?: string; description?: string; eventId?: string; status?: string; votingEnabled?: boolean }}
          events={allEvents}
          onClose={() => setEditingFolder(null)}
          onSaved={() => { setEditingFolder(null); loadMedia(selectedFolderIdRef.current, 0, true); }}
        />
      )}

      {/* Delete Folder Dialog */}
      <Dialog open={deleteFolderDialog} onOpenChange={v => !v && setDeleteFolderDialog(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 size={16} /> Delete Folder
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <p className="text-sm text-foreground">
              You're about to delete <strong>"{selectedFolder?.folderName}"</strong>.
            </p>
            <p className="text-xs text-muted-foreground">
              This folder contains <strong>{selectedFolder ? folders.find(f => f.id === selectedFolder.id)?.media.length ?? 0 : 0} media item{(selectedFolder ? folders.find(f => f.id === selectedFolder.id)?.media.length ?? 0 : 0) !== 1 ? 's' : ''}</strong>. Choose what to do with them:
            </p>
          </div>
          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              variant="destructive"
              className="w-full"
              disabled={deletingFolder}
              onClick={() => handleDeleteFolder(true)}
            >
              <Trash2 size={14} className="mr-1.5" />
              {deletingFolder ? 'Deleting…' : 'Delete folder & all media'}
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={deletingFolder}
              onClick={() => handleDeleteFolder(false)}
            >
              Delete folder only (keep media)
            </Button>
            <Button variant="ghost" className="w-full" disabled={deletingFolder} onClick={() => setDeleteFolderDialog(false)}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
