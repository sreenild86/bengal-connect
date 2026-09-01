import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { adminSaveFolder, adminDeleteFolder } from 'zitejs/api';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { Switch } from '@project/components/ui/switch';
import { Trash2, Heart } from 'lucide-react';

interface Props {
  initial?: { id: string; folderName?: string; description?: string; eventId?: string; status?: string; votingEnabled?: boolean };
  events: { id: string; eventTitle?: string }[];
  onClose: () => void;
  onSaved: () => void;
}

export default function FolderFormModal({ initial, events, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    folderName: initial?.folderName ?? '',
    description: initial?.description ?? '',
    eventId: initial?.eventId ?? '',
    status: (initial?.status as 'Draft' | 'Published') ?? 'Draft',
    votingEnabled: initial?.votingEnabled ?? false,
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminSaveFolder({
        id: initial?.id,
        folderName: form.folderName,
        description: form.description || undefined,
        eventId: form.eventId || undefined,
        status: form.status,
        votingEnabled: form.votingEnabled,
      });
      toast.success(initial ? 'Folder updated!' : 'Folder created!');
      onSaved();
    } catch { toast.error('Failed to save folder'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!initial?.id) return;
    try {
      await adminDeleteFolder({ id: initial.id });
      toast.success('Folder deleted');
      onSaved();
    } catch { toast.error('Failed to delete folder'); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit Folder' : 'New Media Folder'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Folder Name *</Label>
            <Input required placeholder="e.g. Durga Puja 2024" value={form.folderName} onChange={e => setForm(f => ({ ...f, folderName: e.target.value }))} />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={2} placeholder="Optional description..." value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
          <div>
            <Label>Linked Event (optional)</Label>
            <Select value={form.eventId} onValueChange={v => setForm(f => ({ ...f, eventId: v === 'none' ? '' : v }))}>
              <SelectTrigger><SelectValue placeholder="Select an event…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No event</SelectItem>
                {events.map(ev => (
                  <SelectItem key={ev.id} value={ev.id}>{ev.eventTitle ?? ev.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v as 'Draft' | 'Published' }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Draft">🔒 Draft — hidden from public</SelectItem>
                <SelectItem value="Published">🌐 Published — visible to all</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Voting toggle */}
          <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <Heart size={14} className="text-pink-500" />
              <div>
                <Label className="cursor-pointer">Enable Voting</Label>
                <p className="text-xs text-muted-foreground">Members can vote for their favourite photo</p>
              </div>
            </div>
            <Switch checked={form.votingEnabled} onCheckedChange={v => setForm(f => ({ ...f, votingEnabled: v }))} />
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving} className="flex-1">{saving ? 'Saving…' : initial ? 'Save Changes' : 'Create Folder'}</Button>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            {initial && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="text-destructive hover:text-destructive"><Trash2 size={16} /></Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this folder?</AlertDialogTitle>
                    <AlertDialogDescription>Media inside will become unorganised (not deleted). This cannot be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
