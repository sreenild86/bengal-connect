import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { uploadFile } from 'zitejs/upload';
import { memberSaveMedia, adminSaveMedia } from 'zitejs/api';
import { toast } from 'sonner';
import { Upload, Play, X, CheckCircle2, Loader2, AlertCircle, AlertTriangle, ShieldAlert, Globe, Lock } from 'lucide-react';

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

// Explicit allowlist — SVG excluded (embeds JS), executables excluded
const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']);
const ALLOWED_VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v']);
const ALLOWED_EXT = new Set([...ALLOWED_IMAGE_EXT, ...ALLOWED_VIDEO_EXT]);

// The accept string for the file picker — only these MIME types / extensions are shown
const ACCEPT =
  'image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,image/avif,' +
  'video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska,video/mp4,' +
  '.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.avif,.mp4,.webm,.mov,.avi,.mkv,.m4v';

function getExt(filename: string): string {
  return (filename.split('.').pop() ?? '').toLowerCase();
}

interface Folder { id: string; folderName?: string; }

interface Props {
  folders: Folder[];
  defaultFolderId?: string;
  isAdmin?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

function isPhotowalkFolder(folderId: string, folders: Folder[]): boolean {
  const f = folders.find(x => x.id === folderId);
  return !!f?.folderName && f.folderName.toLowerCase().includes('photowalk');
}

interface FileEntry {
  id: string;
  file: File;
  preview: string | null;
  title: string;
  mediaType: 'Image' | 'Video';
  visibility: 'Public' | 'Members Only';
  status: 'pending' | 'uploading' | 'done' | 'error';
  sizeError: boolean;
  typeError: boolean; // disallowed extension
}

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

export default function MemberUploadModal({ folders, defaultFolderId, isAdmin, onClose, onSaved }: Props) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [caption, setCaption] = useState('');
  const [folderId, setFolderId] = useState(defaultFolderId ?? 'none');
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    const entries: FileEntry[] = arr.map(f => {
      const ext = getExt(f.name);
      const typeError = !ALLOWED_EXT.has(ext);
      const isVideo = ALLOWED_VIDEO_EXT.has(ext) || f.type.startsWith('video/');
      return {
        id: `${f.name}-${f.size}-${Date.now()}-${Math.random()}`,
        file: f,
        preview: !typeError && f.type.startsWith('image/') ? URL.createObjectURL(f) : null,
        title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' '),
        mediaType: isVideo ? 'Video' : 'Image',
        visibility: 'Public',
        status: 'pending',
        sizeError: f.size > MAX_FILE_SIZE,
        typeError,
      };
    });
    setFiles(prev => [...prev, ...entries]);
  };

  const removeFile = (id: string) => setFiles(prev => prev.filter(f => f.id !== id));

  const updateTitle = (id: string, title: string) =>
    setFiles(prev => prev.map(f => f.id === id ? { ...f, title } : f));

  const toggleVisibility = (id: string) =>
    setFiles(prev => prev.map(f => f.id === id
      ? { ...f, visibility: f.visibility === 'Public' ? 'Members Only' : 'Public' }
      : f));

  const validFiles = files.filter(f => !f.sizeError && !f.typeError);
  const hasInvalidFiles = files.some(f => f.sizeError || f.typeError);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validFiles.length === 0) return;
    setUploading(true);

    let successCount = 0;
    for (const entry of validFiles) {
      setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'uploading' } : f));
      try {
        const { fileUrl } = await uploadFile({ data: entry.file, filename: entry.file.name });
        const payload = {
          title: entry.title.trim() || entry.file.name,
          caption: caption.trim() || undefined,
          mediaType: entry.mediaType,
          mediaUrl: fileUrl,
          folderId: folderId === 'none' ? undefined : folderId,
          visibility: entry.visibility,
        };
        if (isAdmin) {
          await adminSaveMedia({ ...payload, status: 'Published' });
        } else {
          await memberSaveMedia(payload);
        }
        setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'done' } : f));
        successCount++;
      } catch {
        setFiles(prev => prev.map(f => f.id === entry.id ? { ...f, status: 'error' } : f));
      }
    }

    setUploading(false);
    if (successCount > 0) {
      const isPhotowalk = !isAdmin && folderId !== 'none' && isPhotowalkFolder(folderId, folders);
      if (isPhotowalk) {
        toast.success(`${successCount} file${successCount > 1 ? 's' : ''} uploaded! Your photos are pending approval and will appear once reviewed.`, { duration: 6000 });
      } else {
        toast.success(`${successCount} file${successCount > 1 ? 's' : ''} uploaded successfully! 🎉`);
      }
      onSaved();
    } else {
      toast.error('All uploads failed. Please try again.');
    }
  };

  const allDone = validFiles.length > 0 && validFiles.every(f => f.status === 'done');

  return (
    <Dialog open onOpenChange={uploading ? undefined : onClose}>
      <DialogContent className="max-w-lg w-full mx-4 max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Upload Photos / Videos</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-1 min-h-0">
          {/* Drop zone */}
          <div
            onDrop={e => { e.preventDefault(); if (e.dataTransfer.files) addFiles(e.dataTransfer.files); }}
            onDragOver={e => e.preventDefault()}
            onClick={() => inputRef.current?.click()}
            className="border-2 border-dashed border-border rounded-xl p-6 flex flex-col items-center gap-2 cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors text-center shrink-0"
          >
            <Upload size={24} className="text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">Tap to select or drop files</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Images (jpg, png, gif, webp, heic, avif) · Videos (mp4, webm, mov, avi, mkv) · max 25 MB
              </p>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              multiple
              className="hidden"
              onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }}
            />
          </div>

          {/* Notices */}
          <div className="flex flex-col gap-2 shrink-0">
            <div className="flex items-start gap-2 rounded-lg bg-muted/50 border border-border px-3 py-2.5 text-xs text-muted-foreground">
              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-500" />
              <span>
                <strong className="text-foreground">Video size limit: 25 MB.</strong>{' '}
                For longer videos, compress first using{' '}
                <a href="https://www.handbrake.fr" target="_blank" rel="noopener noreferrer"
                  className="underline hover:text-foreground" onClick={e => e.stopPropagation()}>
                  HandBrake
                </a>{' '}
                or{' '}
                <a href="https://www.freeconvert.com/video-compressor" target="_blank" rel="noopener noreferrer"
                  className="underline hover:text-foreground" onClick={e => e.stopPropagation()}>
                  FreeConvert
                </a>.
              </span>
            </div>
            <div className="flex items-start gap-2 rounded-lg bg-muted/50 border border-border px-3 py-2.5 text-xs text-muted-foreground">
              <ShieldAlert size={13} className="mt-0.5 shrink-0 text-primary/70" />
              <span>
                <strong className="text-foreground">Allowed types only:</strong>{' '}
                Images: jpg, png, gif, webp, heic, heif, avif · Videos: mp4, webm, mov, avi, mkv, m4v.
                Other file types (svg, exe, html, etc.) are blocked for security.
              </span>
            </div>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="flex flex-col gap-2 overflow-y-auto max-h-56 pr-1">
              {files.map(entry => (
                <div key={entry.id}
                  className={`flex items-center gap-3 border rounded-lg p-2 ${
                    entry.typeError
                      ? 'border-destructive/40 bg-destructive/5'
                      : entry.sizeError
                        ? 'border-amber-400/40 bg-amber-50/10'
                        : 'border-border bg-muted/30'
                  }`}>
                  {/* Thumbnail */}
                  <div className="shrink-0 w-12 h-12 rounded-md overflow-hidden bg-muted flex items-center justify-center border border-border">
                    {entry.typeError ? (
                      <ShieldAlert size={16} className="text-destructive" />
                    ) : entry.preview ? (
                      <img src={entry.preview} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Play size={16} className="text-muted-foreground" />
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    {entry.typeError ? (
                      <>
                        <p className="text-xs font-medium text-destructive truncate">{entry.file.name}</p>
                        <p className="text-xs text-destructive/80 mt-0.5">
                          .{getExt(entry.file.name) || '?'} files are not allowed
                        </p>
                      </>
                    ) : entry.sizeError ? (
                      <>
                        <p className="text-xs font-medium text-amber-600 truncate">{entry.file.name}</p>
                        <p className="text-xs text-amber-600/80 mt-0.5">
                          {formatSize(entry.file.size)} — exceeds 25 MB limit
                        </p>
                      </>
                    ) : (
                      <>
                        <Input
                          value={entry.title}
                          onChange={e => updateTitle(entry.id, e.target.value)}
                          placeholder="Title…"
                          className="h-8 text-sm"
                          disabled={entry.status === 'uploading' || entry.status === 'done'}
                        />
                        <div className="flex items-center gap-2 mt-1">
                          <button
                            type="button"
                            onClick={() => toggleVisibility(entry.id)}
                            disabled={entry.status === 'uploading' || entry.status === 'done'}
                            className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition-colors shrink-0 ${
                              entry.visibility === 'Public'
                                ? 'border-green-500/40 bg-green-500/10 text-green-700'
                                : 'border-blue-500/40 bg-blue-500/10 text-blue-700'
                            } ${entry.status === 'uploading' || entry.status === 'done' ? 'opacity-50 cursor-default' : 'hover:opacity-80 cursor-pointer'}`}
                          >
                            {entry.visibility === 'Public'
                              ? <><Globe size={10} /> Public</>
                              : <><Lock size={10} /> Members Only</>}
                          </button>
                          <span className="text-xs text-muted-foreground truncate">
                            {entry.file.name} · {formatSize(entry.file.size)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Status / remove */}
                  <div className="shrink-0">
                    {(entry.status === 'pending' || entry.sizeError || entry.typeError) && (
                      <button type="button" onClick={() => removeFile(entry.id)}
                        className="p-1 rounded-full text-muted-foreground hover:text-foreground">
                        <X size={14} />
                      </button>
                    )}
                    {entry.status === 'uploading' && <Loader2 size={16} className="animate-spin text-primary" />}
                    {entry.status === 'done' && <CheckCircle2 size={16} className="text-green-500" />}
                    {entry.status === 'error' && <AlertCircle size={16} className="text-destructive" />}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Shared fields */}
          <div className="grid grid-cols-1 gap-3 shrink-0">
            <div>
              <Label>Folder</Label>
              <Select value={folderId} onValueChange={setFolderId} disabled={uploading}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a folder…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">📂 No folder (general)</SelectItem>
                  {folders.map(f => (
                    <SelectItem key={f.id} value={f.id}>📁 {f.folderName ?? 'Untitled'}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Caption <span className="text-muted-foreground text-xs font-normal">(optional · applies to all)</span></Label>
              <Input value={caption} onChange={e => setCaption(e.target.value)}
                placeholder="Add a short description…" disabled={uploading} />
            </div>
          </div>

          {hasInvalidFiles && validFiles.length === 0 && (
            <p className="text-xs text-destructive text-center shrink-0">
              No valid files to upload. Remove the flagged files or choose allowed file types.
            </p>
          )}

          {!isAdmin && folderId !== 'none' && isPhotowalkFolder(folderId, folders) && (
            <>
              <div className="flex items-start gap-2 rounded-lg bg-blue-50/60 border border-blue-200 px-3 py-2.5 text-xs text-blue-800 shrink-0">
                <span className="mt-0.5 shrink-0 text-sm leading-none">📸</span>
                <span>
                  <strong>Photowalk Guidelines:</strong> Only original, unedited photos taken during the photowalk are allowed. AI-generated or AI-modified photos will be rejected during review.
                </span>
              </div>
              <div className="flex items-start gap-2 rounded-lg bg-amber-50/50 border border-amber-200 px-3 py-2.5 text-xs text-amber-800 shrink-0">
                <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-500" />
                <span>
                  <strong>Approval required:</strong> Photos uploaded to Photowalk folders will be reviewed by an admin or photo approver before appearing in the gallery.
                </span>
              </div>
            </>
          )}

          <div className="flex gap-2 shrink-0">
            <Button type="submit" disabled={validFiles.length === 0 || uploading || allDone} className="flex-1">
              {uploading
                ? <><Loader2 size={14} className="animate-spin mr-2" />Uploading…</>
                : allDone
                  ? 'Done'
                  : `Upload ${validFiles.length > 0 ? `${validFiles.length} file${validFiles.length > 1 ? 's' : ''}` : ''}`}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={uploading}>
              {allDone ? 'Close' : 'Cancel'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
