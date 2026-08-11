import { useEffect, useState, useCallback } from 'react';
import {
  volunteerGetUpdates, volunteerSaveUpdate, volunteerDeleteUpdate,
} from 'zitejs/api';
import type { VolunteerGetUpdatesOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { toast } from 'sonner';
import {
  Plus, Pencil, Trash2, RefreshCw, Search, Megaphone,
  AlertTriangle, AlertCircle, Info, Trophy, Calendar, Globe,
} from 'lucide-react';
import { format } from 'date-fns';

type Update = VolunteerGetUpdatesOutputType['updates'][0];
type EventOption = VolunteerGetUpdatesOutputType['events'][0];
type TournamentOption = VolunteerGetUpdatesOutputType['tournaments'][0];

const PRIORITY_CONFIG: Record<string, { icon: typeof Info; color: string; bg: string }> = {
  Normal: { icon: Info, color: 'text-muted-foreground', bg: 'bg-muted/40' },
  Important: { icon: AlertCircle, color: 'text-amber-600', bg: 'bg-amber-50' },
  Urgent: { icon: AlertTriangle, color: 'text-destructive', bg: 'bg-destructive/10' },
};

const CAT_ICON: Record<string, typeof Globe> = {
  Event: Calendar,
  Tournament: Trophy,
  General: Globe,
};

/* ─── Form Dialog ─── */
function UpdateFormDialog({ open, onClose, onSaved, editing, events, tournaments }: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  editing: Update | null;
  events: EventOption[];
  tournaments: TournamentOption[];
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<'Event' | 'Tournament' | 'General'>('General');
  const [related, setRelated] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'Important' | 'Urgent'>('Normal');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setTitle(editing.title);
      setContent(editing.content);
      setCategory(editing.category as 'Event' | 'Tournament' | 'General');
      setRelated(editing.relatedName ?? '');
      setPriority(editing.priority as 'Normal' | 'Important' | 'Urgent');
    } else {
      setTitle(''); setContent(''); setCategory('General'); setRelated(''); setPriority('Normal');
    }
  }, [editing, open]);

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) { toast.error('Title and content are required'); return; }
    setSaving(true);
    try {
      await volunteerSaveUpdate({
        id: editing?.id,
        title: title.trim(),
        content: content.trim(),
        category,
        relatedEventOrTournament: related || undefined,
        priority,
      });
      toast.success(editing ? 'Update edited!' : 'Update posted!');
      onSaved();
      onClose();
    } catch { toast.error('Failed to save update'); }
    finally { setSaving(false); }
  };

  const relatedOptions = category === 'Event' ? events : category === 'Tournament' ? tournaments : [];

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone size={18} />
            {editing ? 'Edit Update' : 'Post New Update'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-1 block">Title *</label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Venue change for Cricket Tournament" />
          </div>
          <div>
            <label className="text-sm font-medium text-foreground mb-1 block">Content *</label>
            <Textarea value={content} onChange={e => setContent(e.target.value)} rows={4} placeholder="Describe the update in detail…" className="resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Category</label>
              <Select value={category} onValueChange={v => { setCategory(v as any); setRelated(''); }}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Event">🗓 Event</SelectItem>
                  <SelectItem value="Tournament">🏆 Tournament</SelectItem>
                  <SelectItem value="General">🌐 General</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">Priority</label>
              <Select value={priority} onValueChange={v => setPriority(v as any)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Normal">Normal</SelectItem>
                  <SelectItem value="Important">⚠️ Important</SelectItem>
                  <SelectItem value="Urgent">🚨 Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {relatedOptions.length > 0 && (
            <div>
              <label className="text-sm font-medium text-foreground mb-1 block">
                Related {category}
              </label>
              <Select value={related || '_none'} onValueChange={v => setRelated(v === '_none' ? '' : v)}>
                <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select…" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">— None —</SelectItem>
                  {relatedOptions.map(o => (
                    <SelectItem key={o.id} value={o.name}>{o.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <Button className="w-full gap-2" onClick={handleSave} disabled={saving || !title.trim() || !content.trim()}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Post Update'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Update Card ─── */
function UpdateCard({ update, onEdit, onDelete }: {
  update: Update;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const cfg = PRIORITY_CONFIG[update.priority] ?? PRIORITY_CONFIG.Normal;
  const PIcon = cfg.icon;
  const CatIcon = CAT_ICON[update.category] ?? Globe;

  return (
    <Card className={`transition-shadow hover:shadow-sm ${update.priority === 'Urgent' ? 'border-destructive/40' : update.priority === 'Important' ? 'border-amber-300' : ''}`}>
      <CardContent className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <PIcon size={15} className={cfg.color} />
            <h3 className="font-semibold text-foreground text-sm leading-tight">{update.title}</h3>
          </div>
          {update.isOwn && (
            <div className="flex items-center gap-1 shrink-0">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit}><Pencil size={13} /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={onDelete}><Trash2 size={13} /></Button>
            </div>
          )}
        </div>
        <p className="text-sm text-foreground/80 whitespace-pre-wrap">{update.content}</p>
        <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground pt-1">
          <Badge variant="outline" className="text-[10px] gap-1">
            <CatIcon size={10} />{update.category}
          </Badge>
          {update.relatedName && (
            <Badge variant="secondary" className="text-[10px]">{update.relatedName}</Badge>
          )}
          {update.priority !== 'Normal' && (
            <Badge variant={update.priority === 'Urgent' ? 'destructive' : 'outline'} className="text-[10px]">
              {update.priority}
            </Badge>
          )}
          <span className="ml-auto">
            👤 {update.postedByName}
            {update.createdAt && ` · ${(() => { try { return format(new Date(update.createdAt), 'dd MMM, h:mm a'); } catch { return ''; }})()}`}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Main Panel ─── */
export default function VolunteerUpdatesPanel() {
  const [updates, setUpdates] = useState<Update[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [tournaments, setTournaments] = useState<TournamentOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState('all');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Update | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Update | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await volunteerGetUpdates({ category: filterCat as any });
      setUpdates(res.updates);
      setEvents(res.events);
      setTournaments(res.tournaments);
    } catch { toast.error('Failed to load updates'); }
    finally { setLoading(false); }
  }, [filterCat]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await volunteerDeleteUpdate({ id: deleteTarget.id });
      setUpdates(prev => prev.filter(u => u.id !== deleteTarget.id));
      toast.success('Update deleted');
    } catch { toast.error('Failed to delete'); }
    finally { setDeleteTarget(null); }
  };

  const filtered = updates.filter(u => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return u.title.toLowerCase().includes(q) || u.content.toLowerCase().includes(q) || u.postedByName.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Megaphone size={18} className="text-primary" />
            Volunteer Updates Board
          </h2>
          <p className="text-xs text-muted-foreground">Post and view updates about events, tournaments, or general info — visible to all volunteers.</p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => { setEditing(null); setFormOpen(true); }}>
          <Plus size={14} /> Post Update
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search updates…" className="pl-8 h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterCat} onValueChange={setFilterCat}>
          <SelectTrigger className="h-9 text-sm w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            <SelectItem value="event">🗓 Events</SelectItem>
            <SelectItem value="tournament">🏆 Tournaments</SelectItem>
            <SelectItem value="general">🌐 General</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" className="h-9" onClick={load}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground border border-dashed border-border rounded-xl">
          <Megaphone size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No updates yet</p>
          <p className="text-sm mt-1">Be the first to post an update for the volunteer team!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(u => (
            <UpdateCard
              key={u.id}
              update={u}
              onEdit={() => { setEditing(u); setFormOpen(true); }}
              onDelete={() => setDeleteTarget(u)}
            />
          ))}
        </div>
      )}

      <UpdateFormDialog
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSaved={load}
        editing={editing}
        events={events}
        tournaments={tournaments}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={o => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this update?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
