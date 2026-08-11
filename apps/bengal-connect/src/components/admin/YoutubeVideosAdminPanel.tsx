import { useEffect, useState } from 'react';
import { adminSaveYoutubeVideo, adminDeleteYoutubeVideo, getYoutubeVideos } from 'zitejs/api';
import type { GetYoutubeVideosOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Plus, Pencil, Trash2, Youtube, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';

type Video = GetYoutubeVideosOutputType['videos'][0] & { active?: boolean; sortOrder?: number };

type FormState = {
  id?: string;
  title: string;
  youTubeUrl: string;
  description: string;
  sortOrder: number;
  active: boolean;
};

const empty: FormState = { title: '', youTubeUrl: '', description: '', sortOrder: 10, active: true };

function extractYoutubeId(url: string): string | null {
  const patterns = [
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

interface AllVideo extends Video { active?: boolean; sortOrder?: number; }

export default function YoutubeVideosAdminPanel() {
  const [videos, setVideos] = useState<AllVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);

  const load = () => {
    setLoading(true);
    getYoutubeVideos({})
      .then(r => setVideos(r.videos as AllVideo[]))
      .catch(() => toast.error('Failed to load videos'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openNew = () => setForm({ ...empty });
  const openEdit = (v: AllVideo) => setForm({
    id: v.id,
    title: v.title,
    youTubeUrl: v.youTubeUrl,
    description: v.description ?? '',
    sortOrder: v.sortOrder ?? 10,
    active: v.active ?? true,
  });

  const handleSave = async () => {
    if (!form) return;
    if (!form.title.trim()) { toast.error('Title is required'); return; }
    if (!form.youTubeUrl.trim()) { toast.error('YouTube URL is required'); return; }
    if (!extractYoutubeId(form.youTubeUrl)) { toast.error('Please enter a valid YouTube URL'); return; }

    setSaving(true);
    try {
      await adminSaveYoutubeVideo({
        id: form.id,
        title: form.title.trim(),
        youTubeUrl: form.youTubeUrl.trim(),
        description: form.description.trim() || undefined,
        sortOrder: form.sortOrder,
        active: form.active,
      });
      toast.success(form.id ? 'Video updated!' : 'Video added!');
      setForm(null);
      load();
    } catch { toast.error('Failed to save video'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteYoutubeVideo({ id });
      toast.success('Deleted');
      load();
    } catch { toast.error('Failed to delete'); }
  };

  const previewId = form ? extractYoutubeId(form.youTubeUrl) : null;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">Add YouTube video links to showcase on the home page.</p>
        <Button size="sm" onClick={openNew}><Plus size={15} className="mr-1" />Add Video</Button>
      </div>

      {loading ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : videos.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground text-sm">
          <Youtube size={32} className="mx-auto mb-3 opacity-30" />
          No videos yet. Add YouTube links above to showcase community videos on the home page.
        </div>
      ) : (
        <div className="rounded-xl border overflow-hidden bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60">
                <tr>
                  <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide w-20">Thumb</th>
                  <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide">Title</th>
                  <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide hidden sm:table-cell">URL</th>
                  <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide w-14">Order</th>
                  <th className="text-left px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide w-14">Active</th>
                  <th className="text-right px-3 py-3 font-semibold text-foreground text-xs uppercase tracking-wide w-20">Actions</th>
                </tr>
              </thead>
              <tbody>
                {videos.map((v, i) => {
                  const vid = extractYoutubeId(v.youTubeUrl);
                  return (
                    <tr key={v.id} className={`border-t border-border ${i % 2 === 0 ? 'bg-card' : 'bg-muted/20'}`}>
                      <td className="px-3 py-2">
                        {vid ? (
                          <img src={`https://img.youtube.com/vi/${vid}/default.jpg`} alt={v.title} className="w-16 h-10 object-cover rounded-md border" />
                        ) : (
                          <div className="w-16 h-10 rounded-md bg-muted flex items-center justify-center"><Youtube size={14} className="text-muted-foreground" /></div>
                        )}
                      </td>
                      <td className="px-3 py-2 font-medium max-w-[160px] truncate">{v.title}</td>
                      <td className="px-3 py-2 text-muted-foreground hidden sm:table-cell max-w-[200px] truncate">{v.youTubeUrl}</td>
                      <td className="px-3 py-2 text-muted-foreground">{v.sortOrder ?? 10}</td>
                      <td className="px-3 py-2">
                        {(v as any).active !== false
                          ? <CheckCircle2 size={16} className="text-green-500" />
                          : <XCircle size={16} className="text-muted-foreground" />}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(v)}><Pencil size={13} /></Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive"><Trash2 size={13} /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete this video?</AlertDialogTitle>
                                <AlertDialogDescription>This will remove "{v.title}" from the home page.</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(v.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={!!form} onOpenChange={open => { if (!open) setForm(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{form?.id ? 'Edit Video' : 'Add YouTube Video'}</DialogTitle>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>YouTube URL <span className="text-destructive">*</span></Label>
                <Input
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={form.youTubeUrl}
                  onChange={e => setForm(f => f ? { ...f, youTubeUrl: e.target.value } : f)}
                />
                {/* Thumbnail preview */}
                {previewId && (
                  <div className="relative rounded-lg overflow-hidden aspect-video bg-muted mt-1">
                    <img src={`https://img.youtube.com/vi/${previewId}/hqdefault.jpg`} alt="Preview" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center">
                        <Youtube size={16} className="text-white" />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Title <span className="text-destructive">*</span></Label>
                <Input
                  placeholder="Enter a title for this video"
                  value={form.title}
                  onChange={e => setForm(f => f ? { ...f, title: e.target.value } : f)}
                />
              </div>

              <div className="space-y-2">
                <Label>Description <span className="text-muted-foreground text-xs">(optional)</span></Label>
                <Textarea
                  placeholder="Brief description shown below the video title..."
                  rows={2}
                  value={form.description}
                  onChange={e => setForm(f => f ? { ...f, description: e.target.value } : f)}
                />
              </div>

              <div className="flex gap-4">
                <div className="space-y-2 flex-1">
                  <Label>Sort Order</Label>
                  <Input
                    type="number"
                    value={form.sortOrder}
                    onChange={e => setForm(f => f ? { ...f, sortOrder: Number(e.target.value) } : f)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Active</Label>
                  <div className="flex items-center h-9 gap-2">
                    <Switch
                      checked={form.active}
                      onCheckedChange={v => setForm(f => f ? { ...f, active: v } : f)}
                    />
                    <span className="text-sm text-muted-foreground">{form.active ? 'Visible' : 'Hidden'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save Video'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
