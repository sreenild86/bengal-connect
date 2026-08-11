import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { uploadFile } from 'zitejs/upload';
import { UploadCloud, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminSaveSlideInputType, AdminGetSlidesOutputType } from 'zitejs/api';

type Slide = AdminGetSlidesOutputType['slides'][0];

interface Props {
  initial?: Slide;
  onSave: (v: AdminSaveSlideInputType) => Promise<void>;
  onClose: () => void;
}

export default function SlideForm({ initial, onSave, onClose }: Props) {
  const [form, setForm] = useState<AdminSaveSlideInputType>({
    id: initial?.id,
    label: initial?.label ?? '',
    caption: initial?.caption ?? '',
    imageUrl: initial?.imageUrl ?? '',
    sortOrder: initial?.sortOrder ?? 1,
    active: initial?.active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setForm(f => ({ ...f, imageUrl: fileUrl }));
      toast.success('Image uploaded!');
    } catch { toast.error('Upload failed. Max 25MB.'); }
    finally { setUploading(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl) { toast.error('Please provide an image URL or upload a file.'); return; }
    setSaving(true);
    try { await onSave(form); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{initial ? 'Edit Slide' : 'New Slide'}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label>Label *</Label><Input required placeholder="e.g. Howrah Bridge" value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} /></div>
          <div><Label>Caption</Label><Input placeholder="Short description shown on slide" value={form.caption ?? ''} onChange={e => setForm(f => ({ ...f, caption: e.target.value }))} /></div>
          <div><Label>Sort Order</Label><Input type="number" value={form.sortOrder ?? ''} onChange={e => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))} /></div>

          <div>
            <Label>Upload Image</Label>
            <label className="mt-1 flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-5 cursor-pointer hover:bg-muted/40 transition-colors">
              {uploading ? <Loader2 size={22} className="animate-spin text-muted-foreground" /> : <UploadCloud size={22} className="text-muted-foreground mb-1" />}
              <span className="text-sm text-muted-foreground">{uploading ? 'Uploading…' : 'Click to upload (max 25MB)'}</span>
              <input type="file" className="hidden" accept="image/*" onChange={handleFile} disabled={uploading} />
            </label>
          </div>

          <div>
            <Label>Image URL</Label>
            <Input placeholder="https://…" value={form.imageUrl} onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))} />
            {form.imageUrl && (
              <img src={form.imageUrl} alt="preview" className="mt-2 rounded-lg w-full max-h-40 object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
            )}
          </div>

          <div className="flex items-center gap-3">
            <Switch checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} />
            <Label>Active (show on homepage)</Label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving || uploading} className="flex-1">{saving ? 'Saving…' : 'Save Slide'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
