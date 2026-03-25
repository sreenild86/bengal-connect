import { useEffect, useState } from 'react';
import { adminGetRoles, adminSaveRole, adminDeleteRole, adminAssignMemberRole } from 'zite-endpoints-sdk';
import type { AdminGetRolesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Search, Users, ShieldCheck, Save } from 'lucide-react';

type Role = AdminGetRolesOutputType['roles'][0];
type Member = AdminGetRolesOutputType['members'][0];

const COLORS = ['red','orange','yellow','green','teal','blue','purple','pink','gray'] as const;
const COLOR_HEX: Record<string, string> = {
  red:'#ef4444', orange:'#f97316', yellow:'#eab308', green:'#22c55e',
  teal:'#14b8a6', blue:'#3b82f6', purple:'#a855f7', pink:'#ec4899', gray:'#6b7280',
};

function RoleBadge({ role, small }: { role: Role; small?: boolean }) {
  const hex = COLOR_HEX[role.color ?? 'gray'] ?? COLOR_HEX.gray;
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium border border-border rounded-full bg-card ${small ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'}`}>
      <span className="rounded-full inline-block flex-shrink-0" style={{ width: small ? 6 : 8, height: small ? 6 : 8, backgroundColor: hex }} />
      {role.name}
    </span>
  );
}

function RoleFormDialog({ initial, onSave, onClose }: {
  initial?: Role; onSave: (data: Omit<Role, 'id'> & { id?: string }) => Promise<void>; onClose: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [color, setColor] = useState(initial?.color ?? 'blue');
  const [saving, setSaving] = useState(false);

  const handle = async () => {
    if (!name.trim()) { toast.error('Role name is required'); return; }
    setSaving(true);
    try { await onSave({ id: initial?.id, name: name.trim(), description: description.trim() || undefined, color }); onClose(); }
    catch { toast.error('Failed to save role'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>{initial ? 'Edit Role' : 'Create New Role'}</DialogTitle></DialogHeader>
        <div className="space-y-4 pt-1">
          <div>
            <label className="text-sm font-medium mb-1.5 block">Role Name *</label>
            <Input placeholder="e.g. Volunteer, Drama Member" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">Description</label>
            <Textarea placeholder="Brief description of this role…" value={description} onChange={e => setDescription(e.target.value)} rows={2} className="resize-none" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLORS.map(c => (
                <button key={c} onClick={() => setColor(c)} title={c}
                  className={`w-7 h-7 rounded-full transition-all border-2 ${color === c ? 'border-foreground scale-110' : 'border-transparent hover:scale-105'}`}
                  style={{ backgroundColor: COLOR_HEX[c] }} />
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <Button className="flex-1" onClick={handle} disabled={saving}>{saving ? 'Saving…' : (initial ? 'Update Role' : 'Create Role')}</Button>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RolesTab({ roles, onRefresh }: { roles: Role[]; onRefresh: () => void }) {
  const [editing, setEditing] = useState<Role | null | 'new'>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);

  const handleSave = async (data: Omit<Role, 'id'> & { id?: string }) => {
    await adminSaveRole(data);
    toast.success(data.id ? 'Role updated!' : 'Role created!');
    onRefresh();
  };
  const handleDelete = async () => {
    if (!deleting) return;
    try { await adminDeleteRole({ id: deleting.id }); toast.success('Role deleted'); onRefresh(); }
    catch { toast.error('Failed to delete'); }
    setDeleting(null);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">{roles.length} custom role{roles.length !== 1 ? 's' : ''} defined</p>
        <Button size="sm" onClick={() => setEditing('new')}><Plus size={14} className="mr-1.5" />Create Role</Button>
      </div>
      {roles.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
          <ShieldCheck size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No custom roles yet</p>
          <p className="text-sm mt-1">Create roles like "Volunteer" or "Drama Member"</p>
        </div>
      ) : (
        <div className="space-y-2">
          {roles.map(r => (
            <div key={r.id} className="flex items-start gap-3 p-4 rounded-xl border border-border bg-card hover:bg-muted/20 transition-colors">
              <div className="flex-1 min-w-0">
                <RoleBadge role={r} />
                {r.description && <p className="text-xs text-muted-foreground mt-1.5 ml-1">{r.description}</p>}
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditing(r)}><Pencil size={13} /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeleting(r)}><Trash2 size={13} /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing !== null && <RoleFormDialog initial={editing === 'new' ? undefined : editing} onSave={handleSave} onClose={() => setEditing(null)} />}
      <AlertDialog open={!!deleting} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete role "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This will not remove the role from members already assigned. They'll keep the label until reassigned.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ── Role checkbox picker ──────────────────────────────────────────────────────
function RoleCheckboxes({ roles, selected, onChange }: {
  roles: Role[];
  selected: string[];
  onChange: (names: string[]) => void;
}) {
  const toggle = (name: string) => {
    onChange(selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name]);
  };
  if (roles.length === 0) return <span className="text-xs text-muted-foreground italic">No roles defined</span>;
  return (
    <div className="flex flex-wrap gap-2">
      {roles.map(r => {
        const hex = COLOR_HEX[r.color ?? 'gray'] ?? COLOR_HEX.gray;
        const checked = selected.includes(r.name);
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => toggle(r.name)}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border transition-all ${
              checked
                ? 'border-border bg-card text-foreground shadow-sm scale-105'
                : 'border-dashed border-border text-muted-foreground hover:border-border/80'
            }`}
          >
            <span className="rounded-full shrink-0" style={{ width: 7, height: 7, backgroundColor: hex, opacity: checked ? 1 : 0.4 }} />
            {r.name}
            {checked && <Checkbox checked className="h-3 w-3 ml-0.5" />}
          </button>
        );
      })}
    </div>
  );
}

function AssignTab({ members, roles, onRefresh }: { members: Member[]; roles: Role[]; onRefresh: () => void }) {
  const [search, setSearch] = useState('');
  const [pendingChanges, setPendingChanges] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const filtered = members.filter(m => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const digits = q.replace(/\D/g, '');
    return (
      m.fullName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.phone ?? '').toLowerCase().includes(q) ||
      (digits.length > 0 && (m.phone ?? '').replace(/\D/g, '').includes(digits))
    );
  });

  const handleSaveAll = async () => {
    const entries = Object.entries(pendingChanges);
    if (entries.length === 0) return;
    setSaving(true);
    try {
      await Promise.all(entries.map(([memberId, roleNames]) => adminAssignMemberRole({ memberId, roleNames })));
      toast.success(`Updated ${entries.length} member role${entries.length > 1 ? 's' : ''}`);
      setPendingChanges({});
      onRefresh();
    } catch { toast.error('Failed to save some changes'); }
    finally { setSaving(false); }
  };

  const getEffectiveRoles = (m: Member): string[] =>
    pendingChanges[m.id] !== undefined ? pendingChanges[m.id] : m.customRoles;

  const hasChanges = Object.keys(pendingChanges).length > 0;

  return (
    <div>
      <div className="flex gap-2 items-center mb-4">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, email or phone…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        {hasChanges && (
          <Button size="sm" onClick={handleSaveAll} disabled={saving} className="gap-1.5 shrink-0">
            <Save size={13} />
            {saving ? 'Saving…' : `Save ${Object.keys(pendingChanges).length} change${Object.keys(pendingChanges).length > 1 ? 's' : ''}`}
          </Button>
        )}
      </div>
      {roles.length === 0 && (
        <div className="mb-4 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          Create custom roles first in the "Custom Roles" tab before assigning them.
        </div>
      )}

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground border border-dashed border-border rounded-xl">
            No members found
          </div>
        ) : filtered.map(m => {
          const current = getEffectiveRoles(m);
          const isDirty = pendingChanges[m.id] !== undefined;
          return (
            <div
              key={m.id}
              className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border transition-colors ${isDirty ? 'border-primary/30 bg-primary/5' : 'border-border bg-card'}`}
            >
              <div className="sm:w-56 shrink-0 min-w-0">
                <p className="font-medium text-sm text-foreground truncate">{m.fullName}</p>
                <p className="text-xs text-muted-foreground truncate">{m.email}</p>
                {m.phone && <p className="text-xs text-muted-foreground truncate">{m.phone}</p>}
              </div>
              <div className="flex-1">
                <RoleCheckboxes
                  roles={roles}
                  selected={current}
                  onChange={names => setPendingChanges(prev => ({ ...prev, [m.id]: names }))}
                />
                {current.length === 0 && (
                  <span className="text-xs text-muted-foreground italic">No roles assigned</span>
                )}
              </div>
              {isDirty && (
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0 h-7 text-xs"
                  onClick={() => setPendingChanges(prev => { const n = { ...prev }; delete n[m.id]; return n; })}
                >
                  Undo
                </Button>
              )}
            </div>
          );
        })}
      </div>
      {filtered.length > 0 && (
        <p className="text-xs text-muted-foreground mt-3">Showing {filtered.length} of {members.length} approved members</p>
      )}
    </div>
  );
}

export default function RoleManagementPanel() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try { const d = await adminGetRoles({}); setRoles(d.roles); setMembers(d.members); }
    catch { toast.error('Failed to load roles'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;

  return (
    <Tabs defaultValue="roles">
      <TabsList className="mb-4">
        <TabsTrigger value="roles" className="gap-1.5"><ShieldCheck size={14} />Custom Roles</TabsTrigger>
        <TabsTrigger value="assign" className="gap-1.5"><Users size={14} />Assign to Members</TabsTrigger>
      </TabsList>
      <TabsContent value="roles"><RolesTab roles={roles} onRefresh={load} /></TabsContent>
      <TabsContent value="assign"><AssignTab members={members} roles={roles} onRefresh={load} /></TabsContent>
    </Tabs>
  );
}
