import { useEffect, useState } from 'react';
import { adminGetWhatsAppGroups, adminSaveWhatsAppGroup, adminDeleteWhatsAppGroup } from 'zitejs/api';
import type { AdminGetWhatsAppGroupsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@project/components/ui/table';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { Plus, Save, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

type Group = AdminGetWhatsAppGroupsOutputType['groups'][0];
type Row = Omit<Group, 'id'> & { id?: string; key: string; dirty?: boolean };

const CACHE_KEY = 'bbb_whatsAppGroups';

function rowError(r: Row): string | null {
  if (!r.groupName.trim()) return 'Group name is required';
  if (!r.joinedAsValue.trim()) return 'Joined As value is required';
  if (r.visible && !r.whatsAppLink.trim()) return 'Link required when visible';
  if (r.whatsAppLink.trim() && !/^https?:\/\//i.test(r.whatsAppLink.trim())) return 'Link must start with https://';
  return null;
}

export default function WhatsAppLinksPanel() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Row | null>(null);

  const load = () => {
    setLoading(true);
    adminGetWhatsAppGroups({})
      .then(r => setRows(r.groups.map(g => ({ ...g, key: g.id }))))
      .catch(() => toast.error('Failed to load groups'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const update = (key: string, patch: Partial<Row>) =>
    setRows(rs => rs.map(r => (r.key === key ? { ...r, ...patch, dirty: true } : r)));

  const addRow = () => {
    const next = rows.length ? Math.max(...rows.map(r => r.sortOrder)) + 1 : 1;
    setRows(rs => [...rs, {
      key: `new-${Date.now()}`, groupName: `Member ${next}.0`, joinedAsValue: `Bongo Buddies Member ${next}.0`,
      whatsAppLink: '', visible: false, sortOrder: next, dirty: true,
    }]);
  };

  const save = async (r: Row) => {
    const err = rowError(r);
    if (err) { toast.error(err); return; }
    setSavingKey(r.key);
    try {
      const { id } = await adminSaveWhatsAppGroup({
        id: r.id, groupName: r.groupName, joinedAsValue: r.joinedAsValue,
        whatsAppLink: r.whatsAppLink, visible: r.visible, sortOrder: r.sortOrder,
      });
      setRows(rs => rs.map(x => (x.key === r.key ? { ...x, id, dirty: false } : x)));
      sessionStorage.removeItem(CACHE_KEY);
      toast.success(`${r.groupName} saved`);
    } catch (e: any) {
      toast.error(e?.message ?? 'Failed to save');
    } finally { setSavingKey(null); }
  };

  const confirmDelete = async () => {
    const r = toDelete; if (!r) return;
    setToDelete(null);
    if (!r.id) { setRows(rs => rs.filter(x => x.key !== r.key)); return; }
    const prev = rows;
    setRows(rs => rs.filter(x => x.key !== r.key));
    try {
      await adminDeleteWhatsAppGroup({ id: r.id });
      sessionStorage.removeItem(CACHE_KEY);
      toast.success(`${r.groupName} deleted`);
    } catch { setRows(prev); toast.error('Failed to delete'); }
  };

  if (loading) return <div className="space-y-2">{[0, 1, 2].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-border overflow-x-auto bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20">Order</TableHead>
              <TableHead>Group Name</TableHead>
              <TableHead>Joined As Value</TableHead>
              <TableHead className="min-w-[260px]">WhatsApp Link</TableHead>
              <TableHead className="w-20">Visible</TableHead>
              <TableHead className="w-28 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No groups yet. Add one below.</TableCell></TableRow>
            )}
            {rows.map(r => {
              const err = r.dirty ? rowError(r) : null;
              return (
                <TableRow key={r.key}>
                  <TableCell><Input type="number" value={r.sortOrder} onChange={e => update(r.key, { sortOrder: Number(e.target.value) || 0 })} className="h-8 w-16" /></TableCell>
                  <TableCell><Input value={r.groupName} onChange={e => update(r.key, { groupName: e.target.value })} className="h-8" /></TableCell>
                  <TableCell><Input value={r.joinedAsValue} onChange={e => update(r.key, { joinedAsValue: e.target.value })} className="h-8" /></TableCell>
                  <TableCell>
                    <Input value={r.whatsAppLink} placeholder="https://chat.whatsapp.com/..." onChange={e => update(r.key, { whatsAppLink: e.target.value })} className={`h-8 ${err ? 'border-destructive' : ''}`} />
                    {err && <p className="text-[11px] text-destructive mt-1">{err}</p>}
                  </TableCell>
                  <TableCell><Switch checked={r.visible} onCheckedChange={v => update(r.key, { visible: v })} /></TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button size="icon" variant={r.dirty ? 'default' : 'ghost'} className="h-8 w-8" disabled={!r.dirty || !!err || savingKey === r.key} onClick={() => save(r)} title="Save">
                      {savingKey === r.key ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => setToDelete(r)} title="Delete">
                      <Trash2 size={14} />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <Button variant="outline" size="sm" onClick={addRow} className="gap-1"><Plus size={14} /> Add Group</Button>
      <p className="text-xs text-muted-foreground">"Joined As Value" must exactly match the member's Joined As answer (e.g. "Bongo Buddies Member 3.0"). Members see changes within 15 minutes.</p>

      <AlertDialog open={!!toDelete} onOpenChange={o => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.groupName}?</AlertDialogTitle>
            <AlertDialogDescription>Members of this group will no longer see a WhatsApp link.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
