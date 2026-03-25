import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { AdminSaveMediaInputType } from 'zite-endpoints-sdk';
import type { AdminGetAllMediaOutputType } from 'zite-endpoints-sdk';
import { uploadFile } from 'zite-file-upload-sdk';
import { UploadCloud, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

type MediaRecord = AdminGetAllMediaOutputType['media'][0];
type FolderRecord = AdminGetAllMediaOutputType['folders'][0];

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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setForm(f => ({ ...f, mediaUrl: fileUrl, mediaType: file.type.startsWith('video') ? 'Video' : 'Image' }));
      toast.success('File uploaded!');
    } catch { toast.error('Upload failed. Max size is 25MB.'); }
    finally { setUploading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.mediaUrl) { toast.error('Please upload a file or enter a URL.'); return; }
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
              {uploading ? <Loader2 size={24} className="animate-spin text-muted-foreground" /> : <UploadCloud size={24} className="text-muted-foreground mb-1" />}
              <span className="text-sm text-muted-foreground">{uploading ? 'Uploading…' : 'Click to upload (max 25MB)'}</span>
              <input type="file" className="hidden" accept="image/*,video/*" onChange={handleFileChange} disabled={uploading} />
            </label>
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
