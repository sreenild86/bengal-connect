import { useState, useCallback } from 'react';
import {
  superAdminGetEligibleMembers, superAdminUpdateMemberTags,
} from 'zite-endpoints-sdk';
import type { SuperAdminGetEligibleMembersOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import {
  Users, Download, RefreshCw, Search, Tag, Trophy, Music, Award, UserPlus,
} from 'lucide-react';

type TaggedMember = SuperAdminGetEligibleMembersOutputType['taggedMembers'][0];
type ApprovedMember = SuperAdminGetEligibleMembersOutputType['allApprovedMembers'][0];

const TAG_CONFIG: Record<string, { icon: React.ReactNode; color: string }> = {
  'Cricket Champions': { icon: <Trophy size={11} />, color: 'bg-primary/10 text-primary border-primary/20' },
  'Cricket Runners': { icon: <Award size={11} />, color: 'bg-accent text-accent-foreground border-accent' },
  'Badminton Finalists': { icon: <Award size={11} />, color: 'bg-secondary/80 text-secondary-foreground border-secondary' },
  'Event Performers': { icon: <Music size={11} />, color: 'bg-destructive/10 text-destructive border-destructive/20' },
};

export default function EligibleMembersPanel() {
  const [data, setData] = useState<SuperAdminGetEligibleMembersOutputType | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tagFilter, setTagFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [assignDialog, setAssignDialog] = useState(false);

  const fetchData = useCallback(async (filter: string) => {
    setLoading(true);
    try {
      const res = await superAdminGetEligibleMembers({ tagFilter: filter });
      setData(res);
      setLoaded(true);
    } catch { toast.error('Failed to load members'); }
    finally { setLoading(false); }
  }, []);

  const refresh = () => fetchData(tagFilter);
  const handleFilterChange = (val: string) => { setTagFilter(val); if (loaded) fetchData(val); };

  if (!loaded) {
    return (
      <Card>
        <CardContent className="py-16 flex flex-col items-center justify-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Tag size={24} className="text-primary" />
          </div>
          <div>
            <p className="font-semibold text-foreground">Member Tags Console</p>
            <p className="text-sm text-muted-foreground mt-1">Assign special tags to BBB members — tagged members appear here and are eligible for coupon assignment.</p>
          </div>
          <Button onClick={() => fetchData(tagFilter)} disabled={loading} className="gap-2">
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
            {loading ? 'Loading…' : 'Load Members'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const tagged = data?.taggedMembers ?? [];
  const availableTags = data?.availableTags ?? [];

  // Count per tag
  const allTagged = data?.allApprovedMembers.filter(m => m.tags.length > 0) ?? [];
  const tagCounts: Record<string, number> = {};
  availableTags.forEach(t => { tagCounts[t] = 0; });
  allTagged.forEach(m => m.tags.forEach(t => { tagCounts[t] = (tagCounts[t] ?? 0) + 1; }));

  const filtered = search.trim()
    ? tagged.filter(m => {
        const q = search.toLowerCase();
        return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.phone.includes(search);
      })
    : tagged;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <MiniStat icon={<Users size={15} />} label="Total Tagged" value={allTagged.length} color="bg-primary/10 text-primary" />
        {availableTags.map(tag => {
          const cfg = TAG_CONFIG[tag] ?? { icon: <Tag size={11} />, color: 'bg-muted text-muted-foreground border-border' };
          return (
            <MiniStat key={tag} icon={cfg.icon} label={tag} value={tagCounts[tag] ?? 0} color={cfg.color.split(' ').slice(0, 2).join(' ')} />
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center">
        <Select value={tagFilter} onValueChange={handleFilterChange}>
          <SelectTrigger className="w-[180px] h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tags</SelectItem>
            {availableTags.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="relative flex-1 min-w-[160px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search name, email, phone…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <div className="flex gap-1.5 ml-auto">
          <Button size="sm" onClick={() => setAssignDialog(true)} className="h-8 gap-1.5 text-xs">
            <UserPlus size={13} /> Assign Tags
          </Button>
          <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 gap-1.5 text-xs">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Member</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide hidden sm:table-cell">Contact</th>
                <th className="px-3 py-2.5 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Tags</th>
              </tr>
            </thead>
            <tbody>
              {loading && filtered.length === 0 ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-t border-border"><td colSpan={3} className="px-3 py-2.5"><Skeleton className="h-5 w-full rounded" /></td></tr>
                ))
              ) : filtered.length === 0 ? (
                <tr><td colSpan={3} className="text-center py-10 text-muted-foreground">No tagged members found. Click "Assign Tags" to get started.</td></tr>
              ) : filtered.map((m, i) => (
                <tr key={m.id} className={`border-t border-border transition-colors hover:bg-muted/30 ${i % 2 !== 0 ? 'bg-muted/20' : ''}`}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {m.profilePhoto ? (
                        <img src={m.profilePhoto} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                          {m.name ? m.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
                        </div>
                      )}
                      <span className="font-medium text-foreground truncate max-w-[180px]">{m.name || '—'}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 hidden sm:table-cell">
                    <p className="text-xs text-muted-foreground truncate max-w-[180px]">{m.email}</p>
                    {m.phone && <p className="text-[10px] text-muted-foreground">{m.phone}</p>}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {m.tags.map(tag => {
                        const cfg = TAG_CONFIG[tag] ?? { icon: <Tag size={9} />, color: 'bg-muted text-muted-foreground border-border' };
                        return (
                          <span key={tag} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${cfg.color}`}>
                            {cfg.icon} {tag}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Showing {filtered.length} of {tagged.length} tagged member(s)</p>

      {/* Assign Tags Dialog */}
      {assignDialog && data && (
        <AssignTagsDialog
          allMembers={data.allApprovedMembers}
          availableTags={availableTags}
          onClose={() => setAssignDialog(false)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}

/* ─── Assign Tags Dialog ─── */
function AssignTagsDialog({ allMembers, availableTags, onClose, onSaved }: {
  allMembers: ApprovedMember[];
  availableTags: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedMember, setSelectedMember] = useState<ApprovedMember | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const filtered = search.trim()
    ? allMembers.filter(m => {
        const q = search.toLowerCase();
        return m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.phone.includes(search);
      })
    : allMembers;

  const pickMember = (m: ApprovedMember) => {
    setSelectedMember(m);
    setSelectedTags([...m.tags]);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const handleSave = async () => {
    if (!selectedMember) return;
    setSaving(true);
    try {
      const res = await superAdminUpdateMemberTags({ memberId: selectedMember.id, tags: selectedTags });
      toast.success(res.message);
      // Update local state
      selectedMember.tags = selectedTags;
      setSelectedMember(null);
      setSelectedTags([]);
      onSaved();
    } catch (e: any) { toast.error(e?.message ?? 'Failed to update tags'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag size={18} className="text-primary" /> Assign Special Tags
          </DialogTitle>
        </DialogHeader>

        {!selectedMember ? (
          /* Step 1: Search and pick a member */
          <div className="space-y-3 flex-1 min-h-0">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search member by name, email, phone…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8"
                autoFocus
              />
            </div>
            <div className="max-h-64 overflow-y-auto rounded-lg border border-border divide-y divide-border">
              {filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No members found</p>
              ) : filtered.slice(0, 50).map(m => (
                <button
                  key={m.id}
                  onClick={() => pickMember(m)}
                  className="w-full text-left px-3 py-2.5 flex items-center gap-3 transition-colors hover:bg-muted/50"
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                    {m.name ? m.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : '?'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground truncate">{m.name || '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{m.email}</p>
                  </div>
                  {m.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 shrink-0">
                      {m.tags.map(t => (
                        <Badge key={t} variant="outline" className="text-[9px] py-0">{t}</Badge>
                      ))}
                    </div>
                  )}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground">Showing {Math.min(filtered.length, 50)} of {filtered.length} approved members</p>
          </div>
        ) : (
          /* Step 2: Assign tags to selected member */
          <div className="space-y-4">
            <div className="bg-muted/50 rounded-lg p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary shrink-0">
                {selectedMember.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-foreground">{selectedMember.name}</p>
                <p className="text-xs text-muted-foreground">{selectedMember.email}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { setSelectedMember(null); setSelectedTags([]); }} className="text-xs shrink-0">
                Change
              </Button>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-2 block">Select Tags</label>
              <div className="space-y-2">
                {availableTags.map(tag => {
                  const cfg = TAG_CONFIG[tag] ?? { icon: <Tag size={11} />, color: 'bg-muted text-muted-foreground border-border' };
                  const checked = selectedTags.includes(tag);
                  return (
                    <label
                      key={tag}
                      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/30'
                      }`}
                    >
                      <Checkbox checked={checked} onCheckedChange={() => toggleTag(tag)} />
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.color}`}>
                        {cfg.icon} {tag}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {selectedTags.length === 0 && selectedMember.tags.length > 0 && (
              <p className="text-xs text-destructive">⚠️ Saving with no tags will remove all tags from this member.</p>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          {selectedMember && (
            <Button onClick={handleSave} disabled={saving} className="gap-1.5">
              {saving ? <RefreshCw size={13} className="animate-spin" /> : <Tag size={13} />}
              {saving ? 'Saving…' : 'Save Tags'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MiniStat({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-2.5 p-2.5">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
        <div className="min-w-0">
          <p className="text-base font-bold text-foreground leading-none">{value}</p>
          <p className="text-[9px] text-muted-foreground mt-0.5 truncate">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}
