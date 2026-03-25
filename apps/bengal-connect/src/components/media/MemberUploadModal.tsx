import { useState, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { uploadFile } from 'zite-file-upload-sdk';
import { memberSaveMedia, adminSaveMedia } from 'zite-endpoints-sdk';
import { toast } from 'sonner';
import { Upload, Play, X, Image as ImageIcon } from 'lucide-react';

interface Folder { id: string; folderName?: string; }

interface Props {
  folders: Folder[];
  defaultFolderId?: string;
  isAdmin?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export default function MemberUploadModal({ folders, defaultFolderId, isAdmin, onClose, onSaved }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [folderId, setFolderId] = useState(defaultFolderId ?? 'none');
  const [uploading, setUploading] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const onFileChange = (f: File) => {
    setFile(f);
    const base = f.name.replace(/\.[^.]+$/, '').replace(/[_-]/g, ' ');
    setTitle(base);
    if (f.type.startsWith('image/')) setPreview(URL.createObjectURL(f));
  };

  const clearFile = () => { setFile(null); setPreview(null); setTitle(''); };

  const mediaType = file?.type.startsWith('video/') ? 'Video' : 'Image';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title.trim()) return;
    setUploading(true);
    try {
      setProgressMsg('Uploading file…');
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setProgressMsg('Saving…');
      const payload = {
        title: title.trim(),
        caption: caption.trim() || undefined,
        mediaType: mediaType as 'Image' | 'Video',
        mediaUrl: fileUrl,
        folderId: folderId === 'none' ? undefined : folderId,
      };
      if (isAdmin) {
        await adminSaveMedia({ ...payload, status: 'Published' });
      } else {
        await memberSaveMedia(payload);
      }
      toast.success('Uploaded successfully! 🎉');
      onSaved();
    } catch {
      toast.error('Upload failed. Please try again.');
    } finally {
      setUploading(false);
      setProgressMsg('');
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md w-full mx-4">
        <DialogHeader>
          <DialogTitle>Upload Photo / Video</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-1">
          {/* Drop zone / preview */}
          {!file ? (
            <div
              onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) onFileChange(f); }}
              onDragOver={e => e.preventDefault()}
              onClick={() => inputRef.current?.click()}
              className="border-2 border-dashed border-border rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors text-center"
            >
              <Upload size={28} className="text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Tap to select or drop a file</p>
                <p className="text-xs text-muted-foreground mt-1">Images & videos up to 25MB</p>
              </div>
              <input ref={inputRef} type="file" accept="image/*,video/*" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) onFileChange(f); }} />
            </div>
          ) : (
            <div className="relative rounded-xl overflow-hidden border border-border bg-muted">
              {preview ? (
                <img src={preview} alt="" className="w-full h-44 object-cover" />
              ) : (
                <div className="w-full h-44 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                  <Play size={28} />
                  <p className="text-xs px-4 text-center truncate max-w-full">{file.name}</p>
                </div>
              )}
              <button type="button" onClick={clearFile}
                className="absolute top-2 right-2 bg-background/90 rounded-full p-1.5 text-muted-foreground hover:text-foreground border border-border shadow-sm">
                <X size={14} />
              </button>
              <div className="absolute bottom-2 left-2 bg-background/80 backdrop-blur-sm rounded-full px-2 py-0.5 text-xs flex items-center gap-1 border border-border">
                {mediaType === 'Image' ? <ImageIcon size={10} /> : <Play size={10} />}
                {mediaType}
              </div>
            </div>
          )}

          {/* Folder picker */}
          <div>
            <Label>Folder</Label>
            <Select value={folderId} onValueChange={setFolderId}>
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
            <Label>Title *</Label>
            <Input required value={title} onChange={e => setTitle(e.target.value)} placeholder="Give it a name…" />
          </div>

          <div>
            <Label>Caption <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
            <Input value={caption} onChange={e => setCaption(e.target.value)} placeholder="Add a short description…" />
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="submit" disabled={!file || !title.trim() || uploading} className="flex-1">
              {uploading ? (progressMsg || 'Uploading…') : 'Upload'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={uploading}>Cancel</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
