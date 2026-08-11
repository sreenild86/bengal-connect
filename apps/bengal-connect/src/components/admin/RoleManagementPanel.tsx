import { useEffect, useState, useCallback, useMemo } from 'react';
import { adminGetRoles, adminSaveRole, adminDeleteRole, adminAssignMemberRole, adminSearchMembers } from 'zitejs/api';
import type { AdminGetRolesOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Checkbox } from '@project/components/ui/checkbox';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Search, Users, ShieldCheck, Save, X, UserPlus, Loader2 } from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';

type Role = AdminGetRolesOutputType['roles'][0];
type AssignedMember = AdminGetRolesOutputType['assignedMembers'][0];

const COLORS = ['red','orange','yellow','green','teal','blue','purple','pink','gray'] as const;
const COLOR_HEX: Record<string, string> = {
  red:'#ef4444', orange:'#f97316', yellow:'#eab308', green:'#22c55e',
  teal:'#14b8a6', blue:'#3b82f6', purple:'#a855f7', pink:'#ec4899', gray:'#6b7280',
};

function RoleBadge({ role, small }: { role: Role; small?: boolean }) {
  const hex = COLOR_HEX[role.color ?? 'gray'] ?? COLOR_HEX.gray;
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium border border-border rounded-full bg-card ${small ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1'}`}>
      <span className="rounded-full inline-block flex-shrink-0" style={{ width: small ? 5 : 7, height: small ? 5 : 7, backgroundColor: hex }} />
      {role.name}
    </span>
  );
}

/* ── Role Form Dialog ────────────────────────────────────────────────────── */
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

/* ── Custom Roles Tab ────────────────────────────────────────────────────── */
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

/* ── Role Checkbox Picker ────────────────────────────────────────────────── */
function RoleCheckboxes({ roles, selected, onChange }: {
  roles: Role[]; selected: string[]; onChange: (names: string[]) => void;
}) {
  const toggle = (name: string) => {
    onChange(selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name]);
  };
  if (roles.length === 0) return <span className="text-xs text-muted-foreground italic">No roles defined</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map(r => {
        const hex = COLOR_HEX[r.color ?? 'gray'] ?? COLOR_HEX.gray;
        const checked = selected.includes(r.name);
        return (
          <button key={r.id} type="button" onClick={() => toggle(r.name)}
            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border transition-all ${
              checked ? 'border-border bg-card text-foreground shadow-sm' : 'border-dashed border-border text-muted-foreground hover:border-border/80'
            }`}
          >
            <span className="rounded-full shrink-0" style={{ width: 6, height: 6, backgroundColor: hex, opacity: checked ? 1 : 0.4 }} />
            {r.name}
            {checked && <Checkbox checked className="h-3 w-3 ml-0.5" />}
          </button>
        );
      })}
    </div>
  );
}

/* ── Assigned Members Table ──────────────────────────────────────────────── */
function AssignedMembersTable({ members, roles, onRefresh }: {
  members: AssignedMember[]; roles: Role[]; onRefresh: () => void;
}) {
  const [filter, setFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [pendingChanges, setPendingChanges] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const roleNames = useMemo(() => roles.map(r => r.name), [roles]);

  const filtered = useMemo(() => {
    return members.filter(m => {
      const q = filter.toLowerCase();
      const matchesSearch = !q || m.fullName.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.phone ?? '').toLowerCase().includes(q);
      const effectiveRoles = pendingChanges[m.id] ?? m.customRoles;
      const matchesRole = roleFilter === 'all' || effectiveRoles.includes(roleFilter);
      return matchesSearch && matchesRole;
    });
  }, [members, filter, roleFilter, pendingChanges]);

  const getEffectiveRoles = (m: AssignedMember): string[] =>
    pendingChanges[m.id] !== undefined ? pendingChanges[m.id] : m.customRoles;

  const hasChanges = Object.keys(pendingChanges).length > 0;

  const handleSaveAll = async () => {
    const entries = Object.entries(pendingChanges);
    if (entries.length === 0) return;
    setSaving(true);
    try {
      await Promise.all(entries.map(([memberId, rn]) => adminAssignMemberRole({ memberId, roleNames: rn })));
      toast.success(`Updated ${entries.length} member${entries.length > 1 ? 's' : ''}`);
      setPendingChanges({});
      onRefresh();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const handleRemoveAllRoles = async () => {
    if (!removingId) return;
    try {
      await adminAssignMemberRole({ memberId: removingId, roleNames: [] });
      toast.success('All roles removed');
      setPendingChanges(prev => { const n = { ...prev }; delete n[removingId]; return n; });
      onRefresh();
    } catch { toast.error('Failed to remove roles'); }
    setRemovingId(null);
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Filter assigned members…" value={filter} onChange={e => setFilter(e.target.value)} className="pl-8 h-9 text-sm" />
        </div>
        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
        >
          <option value="all">All Roles</option>
          {roleNames.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        {hasChanges && (
          <Button size="sm" onClick={handleSaveAll} disabled={saving} className="gap-1.5 shrink-0 h-9">
            <Save size={13} />
            {saving ? 'Saving…' : `Save ${Object.keys(pendingChanges).length} change${Object.keys(pendingChanges).length > 1 ? 's' : ''}`}
          </Button>
        )}
      </div>

      {members.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
          <Users size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No members with assigned roles</p>
          <p className="text-sm mt-1">Use the "Assign Role" tab to search and assign roles to members</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground border border-dashed border-border rounded-xl">
          No members match your filter
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 border-b border-border">
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Member</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground hidden sm:table-cell">Contact</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Assigned Roles</th>
                  <th className="text-right px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground w-20">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m, idx) => {
                  const current = getEffectiveRoles(m);
                  const isDirty = pendingChanges[m.id] !== undefined;
                  return (
                    <tr key={m.id} className={`border-b border-border last:border-0 transition-colors ${isDirty ? 'bg-primary/5' : idx % 2 === 0 ? 'bg-card' : 'bg-muted/10'}`}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{m.fullName}</p>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <p className="text-xs text-muted-foreground">{m.email}</p>
                        {m.phone && <p className="text-xs text-muted-foreground">{m.phone}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <RoleCheckboxes
                          roles={roles}
                          selected={current}
                          onChange={names => setPendingChanges(prev => ({ ...prev, [m.id]: names }))}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {isDirty && (
                            <Button size="sm" variant="ghost" className="h-7 text-xs px-2"
                              onClick={() => setPendingChanges(prev => { const n = { ...prev }; delete n[m.id]; return n; })}>
                              Undo
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                            onClick={() => setRemovingId(m.id)} title="Remove all roles">
                            <X size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 bg-muted/20 border-t border-border">
            <p className="text-xs text-muted-foreground">
              Showing {filtered.length} of {members.length} member{members.length !== 1 ? 's' : ''} with roles
            </p>
          </div>
        </div>
      )}

      <AlertDialog open={!!removingId} onOpenChange={o => !o && setRemovingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove all roles?</AlertDialogTitle>
            <AlertDialogDescription>This will remove all custom roles from this member. They will disappear from this table.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemoveAllRoles} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remove All Roles</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ── Search & Assign Tab ─────────────────────────────────────────────────── */
function AssignTab({ roles, onRefresh }: { roles: Role[]; onRefresh: () => void }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AssignedMember[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  const doSearch = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); setSearched(false); return; }
    setSearching(true);
    try {
      const res = await adminSearchMembers({ query: q.trim(), limit: 20 });
      setResults(res.members);
      setSearched(true);
    } catch { toast.error('Search failed'); }
    finally { setSearching(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback(doSearch, 400);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setResults([]);
      setSearched(false);
    } else {
      debouncedSearch(val);
    }
  };

  const getEffectiveRoles = (m: AssignedMember): string[] =>
    pendingChanges[m.id] !== undefined ? pendingChanges[m.id] : m.customRoles;

  const hasChanges = Object.keys(pendingChanges).length > 0;

  const handleSaveAll = async () => {
    const entries = Object.entries(pendingChanges);
    if (entries.length === 0) return;
    setSaving(true);
    try {
      await Promise.all(entries.map(([memberId, rn]) => adminAssignMemberRole({ memberId, roleNames: rn })));
      toast.success(`Updated ${entries.length} member${entries.length > 1 ? 's' : ''}`);
      setPendingChanges({});
      // Re-search to show updated data
      if (query.trim().length >= 2) doSearch(query);
      onRefresh();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      {roles.length === 0 && (
        <div className="mb-4 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          Create custom roles first in the "Custom Roles" tab before assigning them.
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search member by name, email or phone (min 2 chars)…"
            value={query}
            onChange={e => handleQueryChange(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
          {searching && <Loader2 size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground animate-spin" />}
        </div>
        {hasChanges && (
          <Button size="sm" onClick={handleSaveAll} disabled={saving} className="gap-1.5 shrink-0 h-9">
            <Save size={13} />
            {saving ? 'Saving…' : `Save ${Object.keys(pendingChanges).length} change${Object.keys(pendingChanges).length > 1 ? 's' : ''}`}
          </Button>
        )}
      </div>

      {!searched && !searching && (
        <div className="text-center py-14 border border-dashed border-border rounded-xl text-muted-foreground">
          <UserPlus size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">Search to find a member</p>
          <p className="text-sm mt-1.5 max-w-xs mx-auto">Type a member's name, phone number, or email address to look them up and assign roles</p>
        </div>
      )}

      {searched && results.length === 0 && !searching && (
        <div className="text-center py-10 text-muted-foreground border border-dashed border-border rounded-xl">
          <Search size={28} className="mx-auto mb-2 opacity-30" />
          <p className="font-medium">No members found</p>
          <p className="text-sm mt-1">Try a different search term</p>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          {results.map(m => {
            const current = getEffectiveRoles(m);
            const isDirty = pendingChanges[m.id] !== undefined;
            return (
              <div key={m.id}
                className={`flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border transition-colors ${isDirty ? 'border-primary/30 bg-primary/5' : 'border-border bg-card'}`}
              >
                <div className="sm:w-52 shrink-0 min-w-0">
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
                  {current.length === 0 && !isDirty && (
                    <span className="text-xs text-muted-foreground italic">No roles assigned</span>
                  )}
                </div>
                {isDirty && (
                  <Button size="sm" variant="outline" className="shrink-0 h-7 text-xs"
                    onClick={() => setPendingChanges(prev => { const n = { ...prev }; delete n[m.id]; return n; })}>
                    Undo
                  </Button>
                )}
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground mt-2">
            Showing {results.length} result{results.length !== 1 ? 's' : ''}
          </p>
        </div>
      )}
    </div>
  );
}

/* ── Main Panel ──────────────────────────────────────────────────────────── */
export default function RoleManagementPanel() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [assignedMembers, setAssignedMembers] = useState<AssignedMember[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const d = await adminGetRoles({});
      setRoles(d.roles);
      setAssignedMembers(d.assignedMembers);
    }
    catch { toast.error('Failed to load roles'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;

  return (
    <Tabs defaultValue="assigned">
      <TabsList className="mb-4">
        <TabsTrigger value="roles" className="gap-1.5"><ShieldCheck size={14} />Custom Roles</TabsTrigger>
        <TabsTrigger value="assigned" className="gap-1.5"><Users size={14} />Assigned Members ({assignedMembers.length})</TabsTrigger>
        <TabsTrigger value="assign" className="gap-1.5"><UserPlus size={14} />Assign Role</TabsTrigger>
      </TabsList>
      <TabsContent value="roles"><RolesTab roles={roles} onRefresh={load} /></TabsContent>
      <TabsContent value="assigned"><AssignedMembersTable members={assignedMembers} roles={roles} onRefresh={load} /></TabsContent>
      <TabsContent value="assign"><AssignTab roles={roles} onRefresh={load} /></TabsContent>
    </Tabs>
  );
}
