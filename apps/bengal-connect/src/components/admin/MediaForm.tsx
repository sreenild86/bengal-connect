import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import type { AdminSaveMediaInputType } from 'zitejs/api';
import type { AdminGetAllMediaOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { UploadCloud, Loader2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

type MediaRecord = AdminGetAllMediaOutputType['media'][0];
type FolderRecord = AdminGetAllMediaOutputType['folders'][0];

// Explicit allowlist — SVG excluded (embeds JS), executables excluded
const ALLOWED_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'avif']);
const ALLOWED_VIDEO_EXT = new Set(['mp4', 'webm', 'mov', 'avi', 'mkv', 'm4v']);
const ALLOWED_EXT = new Set([...ALLOWED_IMAGE_EXT, ...ALLOWED_VIDEO_EXT]);

const ACCEPT =
  'image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,image/avif,' +
  'video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska,' +
  '.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,.avif,.mp4,.webm,.mov,.avi,.mkv,.m4v';

function getExt(filename: string): string {
  return (filename.split('.').pop() ?? '').toLowerCase();
}

interface Props {
  initial?: MediaRecord;
  folders: FolderRecord[];
  onSave: (v: AdminSaveMediaInputType) => Promise<void>;
  onClose: () => void;
}

export default function MediaForm({ initial, folders, onSave, onClose }: Props) {
  const [form, setForm] = useState<AdminSaveMediaInputType & { folderId?: string }>({
    id: initial?.id,
    title: initial?.title ?? '',
    caption: initial?.caption ?? '',
    mediaType: (initial?.mediaType as 'Image' | 'Video') ?? 'Image',
    mediaUrl: initial?.mediaUrl ?? '',
    status: (initial?.status as 'Draft' | 'Published') ?? 'Draft',
    folderId: initial?.folderId ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [typeError, setTypeError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate extension before uploading
    const ext = getExt(file.name);
    if (!ALLOWED_EXT.has(ext)) {
      setTypeError(`.${ext || 'unknown'} files are not allowed. Allowed images: jpg, png, gif, webp, heic, heif, avif. Allowed videos: mp4, webm, mov, avi, mkv, m4v.`);
      e.target.value = '';
      return;
    }
    setTypeError(null);

    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setForm(f => ({
        ...f,
        mediaUrl: fileUrl,
        mediaType: ALLOWED_VIDEO_EXT.has(ext) ? 'Video' : 'Image',
      }));
      toast.success('File uploaded!');
    } catch { toast.error('Upload failed. Max size is 25MB.'); }
    finally { setUploading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.mediaUrl) { toast.error('Please upload a file or enter a URL.'); return; }

    // Validate URL extension on manual URL entry too
    const ext = getExt(form.mediaUrl.split('?')[0]);
    if (!ALLOWED_EXT.has(ext)) {
      toast.error(`.${ext || 'unknown'} files are not allowed.`);
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: form.id,
        title: form.title,
        caption: form.caption,
        mediaType: form.mediaType,
        mediaUrl: form.mediaUrl,
        status: form.status,
      });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? 'Edit Media' : 'Upload Media'}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Title *</Label><Input required value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} /></div>
          <div><Label>Caption</Label><Textarea rows={2} value={form.caption ?? ''} onChange={e => setForm(f => ({ ...f, caption: e.target.value }))} /></div>

          <div>
            <Label>Folder</Label>
            <Select value={form.folderId ?? 'none'} onValueChange={v => setForm(f => ({ ...f, folderId: v === 'none' ? '' : v }))}>
              <SelectTrigger><SelectValue placeholder="No folder" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No folder (Unorganised)</SelectItem>
                {folders.map(folder => (
                  <SelectItem key={folder.id} value={folder.id}>{folder.folderName ?? folder.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Media Type</Label>
            <Select value={form.mediaType} onValueChange={v => setForm(f => ({ ...f, mediaType: v as 'Image' | 'Video' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Image">Image</SelectItem>
                <SelectItem value="Video">Video</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Upload File</Label>
            <label className="mt-1 flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-6 cursor-pointer hover:bg-muted/40 transition-colors">
              {uploading
                ? <Loader2 size={24} className="animate-spin text-muted-foreground" />
                : <UploadCloud size={24} className="text-muted-foreground mb-1" />}
              <span className="text-sm text-muted-foreground text-center">
                {uploading ? 'Uploading…' : 'Click to upload (max 25MB)'}
              </span>
              <span className="text-xs text-muted-foreground/70 mt-1 text-center">
                jpg, png, gif, webp, heic, avif · mp4, webm, mov, avi, mkv
              </span>
              <input type="file" className="hidden" accept={ACCEPT} onChange={handleFileChange} disabled={uploading} />
            </label>
            {typeError && (
              <div className="mt-2 flex items-start gap-2 rounded-md bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-destructive">
                <ShieldAlert size={13} className="mt-0.5 shrink-0" />
                <span>{typeError}</span>
              </div>
            )}
          </div>

          {form.mediaUrl && (
            <div>
              <Label>URL</Label>
              <Input value={form.mediaUrl} onChange={e => setForm(f => ({ ...f, mediaUrl: e.target.value }))} placeholder="https://…" />
              {form.mediaType === 'Image' && <img src={form.mediaUrl} className="mt-2 rounded-lg max-h-32 object-contain w-full" alt="preview" />}
            </div>
          )}

          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as 'Draft' | 'Published' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Draft">🔒 Draft</SelectItem>
                <SelectItem value="Published">🌐 Published</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving || uploading} className="flex-1">{saving ? 'Saving…' : 'Save'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
