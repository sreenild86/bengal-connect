import { useState, useRef } from 'react';
import { adminSavePageConfig } from 'zite-endpoints-sdk';
import type { AdminGetPageConfigsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { uploadFile } from 'zite-file-upload-sdk';
import { Trash2, Music, Video, Upload, Play, ExternalLink } from 'lucide-react';

type PageConfig = AdminGetPageConfigsOutputType['configs'][0];
type MediaFile = PageConfig['mediaFiles'][0];

function genId() { return Math.random().toString(36).slice(2, 10); }

function MediaCard({ file, onDelete }: { file: MediaFile; onDelete: () => void }) {
  const [playing, setPlaying] = useState(false);
  const Icon = file.fileType === 'audio' ? Music : Video;
  const ext = file.url.split('.').pop()?.toLowerCase() ?? '';

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
        <Icon size={18} className="text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{file.name}</p>
        <p className="text-xs text-muted-foreground uppercase">{ext} · {file.fileType}</p>
        {file.fileType === 'audio' && (
          <audio controls className="mt-1.5 w-full h-7" style={{ height: 28 }} src={file.url} />
        )}
        {file.fileType === 'video' && playing && (
          <video controls autoPlay className="mt-1.5 w-full rounded-lg max-h-40" src={file.url} />
        )}
      </div>
      <div className="flex gap-1 shrink-0">
        {file.fileType === 'video' && !playing && (
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPlaying(true)} title="Preview">
            <Play size={13} />
          </Button>
        )}
        <a href={file.url} target="_blank" rel="noopener noreferrer">
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Open in new tab">
            <ExternalLink size={13} />
          </Button>
        </a>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={onDelete} title="Delete">
          <Trash2 size={13} />
        </Button>
      </div>
    </div>
  );
}

export default function PageMediaManager({ page, onSaved }: {
  page: PageConfig;
  onSaved: () => void;
}) {
  const [files, setFiles] = useState<MediaFile[]>(page.mediaFiles ?? []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAudio = file.type.startsWith('audio/');
    const isVideo = file.type.startsWith('video/');
    if (!isAudio && !isVideo) { toast.error('Only audio or video files are supported'); return; }
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      const mediaFile: MediaFile = {
        id: genId(),
        name: name.trim() || file.name,
        url: fileUrl,
        fileType: isAudio ? 'audio' : 'video',
      };
      setFiles(prev => [...prev, mediaFile]);
      setName('');
      if (fileRef.current) fileRef.current.value = '';
      toast.success('File uploaded! Click "Save Media" to persist.');
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); }
  };

  const handleDelete = (id: string) => setFiles(prev => prev.filter(f => f.id !== id));

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminSavePageConfig({
        id: page.id,
        pageName: page.pageName,
        slug: page.slug,
        description: page.description,
        allowedRoles: page.allowedRoles,
        isCustomPage: page.isCustomPage,
        active: page.active,
        icon: page.icon,
        sortOrder: page.sortOrder,
        layout: page.layout,
        mediaFiles: JSON.stringify(files),
      });
      toast.success('Media saved!');
      onSaved();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Upload Audio or Video</p>
        <div className="flex gap-2">
          <Input
            placeholder="Custom display name (optional)"
            value={name}
            onChange={e => setName(e.target.value)}
            className="flex-1 h-9 text-sm"
          />
          <Button size="sm" variant="outline" className="gap-1.5 shrink-0" disabled={uploading}
            onClick={() => fileRef.current?.click()}>
            <Upload size={13} />
            {uploading ? 'Uploading…' : 'Choose File'}
          </Button>
        </div>
        <input ref={fileRef} type="file" accept="audio/*,video/*" className="sr-only" onChange={handleUpload} />
        <p className="text-xs text-muted-foreground">Supports MP3, WAV, OGG, MP4, WebM, MOV…</p>
      </div>

      {files.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm border border-dashed border-border rounded-xl">
          No media files yet. Upload audio or video above.
        </div>
      ) : (
        <div className="space-y-2">
          {files.map(f => (
            <MediaCard key={f.id} file={f} onDelete={() => handleDelete(f.id)} />
          ))}
        </div>
      )}

      <Button className="w-full gap-1.5" onClick={handleSave} disabled={saving}>
        {saving ? 'Saving…' : `Save Media (${files.length} file${files.length !== 1 ? 's' : ''})`}
      </Button>
    </div>
  );
}
