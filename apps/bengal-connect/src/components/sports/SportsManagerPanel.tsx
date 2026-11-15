import { useEffect, useState } from 'react';
import { getSports, adminSaveSport, adminDeleteSport } from 'zitejs/api';
import type { GetSportsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Switch } from '@project/components/ui/switch';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, QrCode } from 'lucide-react';
import SportPaymentFields from './SportPaymentFields';

type Sport = GetSportsOutputType['sports'][0];

export default function SportsManagerPanel() {
  const [sports, setSports] = useState<Sport[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Sport | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Sport | null>(null);
  const [form, setForm] = useState({ sportName: '', emoji: '🏅', sortOrder: 0, paymentQrUrl: '', paymentUpiId: '' });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    getSports({}).then(r => setSports(r.sports)).catch(() => toast.error('Failed to load')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleSave = async () => {
    if (!form.sportName.trim()) { toast.error('Sport name is required'); return; }
    setSaving(true);
    try {
      await adminSaveSport({ id: editing !== 'new' ? editing?.id : undefined, sportName: form.sportName.trim(), emoji: form.emoji || '🏅', sortOrder: form.sortOrder, paymentQrUrl: form.paymentQrUrl, paymentUpiId: form.paymentUpiId.trim() });
      toast.success(editing === 'new' ? 'Sport added!' : 'Sport updated!');
      setEditing(null); load();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try { await adminDeleteSport({ id: deleting.id }); toast.success('Sport deleted'); load(); }
    catch { toast.error('Failed to delete'); }
    setDeleting(null);
  };

  const openEdit = (s: Sport | 'new') => {
    setEditing(s);
    setForm(s === 'new' ? { sportName: '', emoji: '🏅', sortOrder: sports.length, paymentQrUrl: '', paymentUpiId: '' } : { sportName: s.sportName, emoji: s.emoji, sortOrder: s.sortOrder, paymentQrUrl: s.paymentQrUrl, paymentUpiId: s.paymentUpiId });
  };

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">{sports.length} sport{sports.length !== 1 ? 's' : ''} configured</p>
        <Button size="sm" onClick={() => openEdit('new')}><Plus size={14} className="mr-1.5" /> Add Sport</Button>
      </div>

      <div className="space-y-2">
        {sports.map(s => (
          <div key={s.id} className="flex items-center gap-3 p-4 rounded-xl border border-border bg-card">
            <span className="text-2xl">{s.emoji}</span>
            <div className="flex-1"><p className="font-semibold">{s.sportName}</p><p className="text-xs text-muted-foreground flex items-center gap-1">Order: {s.sortOrder}{(s.paymentQrUrl || s.paymentUpiId) && <span className="inline-flex items-center gap-0.5 text-primary"> · <QrCode size={11} /> Own payment</span>}</p></div>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(s)}><Pencil size={13} /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleting(s)}><Trash2 size={13} /></Button>
          </div>
        ))}
      </div>

      {editing !== null && (
        <Dialog open onOpenChange={o => !o && setEditing(null)}>
          <DialogContent className="max-w-sm max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing === 'new' ? 'Add Sport' : 'Edit Sport'}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Sport Name *</label>
                <Input value={form.sportName} onChange={e => setForm(p => ({ ...p, sportName: e.target.value }))} placeholder="e.g. Cricket" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Emoji</label>
                <Input value={form.emoji} onChange={e => setForm(p => ({ ...p, emoji: e.target.value }))} placeholder="🏏" className="text-center text-xl" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Sort Order</label>
                <Input type="number" value={form.sortOrder} onChange={e => setForm(p => ({ ...p, sortOrder: Number(e.target.value) }))} />
              </div>
              <SportPaymentFields value={{ paymentQrUrl: form.paymentQrUrl, paymentUpiId: form.paymentUpiId }} onChange={v => setForm(p => ({ ...p, ...v }))} />
              <div className="flex gap-2 pt-1">
                <Button className="flex-1" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
                <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog open={!!deleting} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete "{deleting?.sportName}"?</AlertDialogTitle><AlertDialogDescription>This will remove the sport permanently.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
