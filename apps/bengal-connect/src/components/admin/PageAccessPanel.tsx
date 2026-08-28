import { useEffect, useState, useCallback } from 'react';
import {
  adminGetPageConfigs, adminSavePageConfig, adminDeletePageConfig,
  adminGetPageFields, adminSavePageField, adminDeletePageField, adminGetRoles,
} from 'zitejs/api';
import type { AdminGetPageConfigsOutputType, AdminGetPageFieldsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Checkbox } from '@project/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Switch } from '@project/components/ui/switch';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Eye, Settings, FileText, LayoutGrid, GripVertical, Copy, Check, Music2, Smile } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@project/components/ui/popover';
import PageMediaManager from '@/components/admin/PageMediaManager';

// ─── Emoji Picker ─────────────────────────────────────────────────────────────
const EMOJI_GROUPS = [
  { label: 'Community', emojis: ['👥','🤝','🏠','🏛️','🌐','🎪','🏟️','⭐','🌟','💫'] },
  { label: 'Events',    emojis: ['🎉','🎊','🥳','🎈','🎁','🎗️','📅','🗓️','⏰','📍'] },
  { label: 'Culture',   emojis: ['🎵','🎶','🎸','🥁','💃','🕺','🎨','🖼️','🎭','🎬'] },
  { label: 'Food',      emojis: ['🍽️','🍛','🍜','🍲','🥘','🧆','🍰','🎂','🍵','☕'] },
  { label: 'Nature',    emojis: ['🌿','🌺','🌸','🌼','🌳','🌻','🍀','🌱','🦋','🌈'] },
  { label: 'People',    emojis: ['👤','👶','🧒','👦','👧','🧑','👩','👨','👴','👵'] },
  { label: 'Objects',   emojis: ['📌','📎','🔖','📋','📝','✉️','📬','📢','🔔','💡'] },
  { label: 'Symbols',   emojis: ['❤️','💛','💚','💙','💜','🏅','🥇','🔑','🌐','♾️'] },
];

function EmojiPickerPopover({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const pick = (e: string) => { onChange(e); setOpen(false); };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button"
          className="w-14 h-10 text-2xl flex items-center justify-center rounded-lg border border-border bg-card hover:bg-muted/50 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
          title="Pick an icon">
          {value || <Smile size={18} className="text-muted-foreground" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" side="bottom" align="start">
        <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
          {EMOJI_GROUPS.map(g => (
            <div key={g.label}>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{g.label}</p>
              <div className="grid grid-cols-10 gap-0.5">
                {g.emojis.map(e => (
                  <button key={e} type="button" onClick={() => pick(e)}
                    className={`text-lg w-6 h-6 flex items-center justify-center rounded hover:bg-muted transition-colors ${value === e ? 'bg-primary/10 ring-1 ring-primary/40' : ''}`}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-border pt-2 mt-2 flex items-center gap-2">
          <input
            className="flex-1 h-8 rounded-md border border-border bg-background px-2 text-sm text-center focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Paste any emoji…" value={custom} onChange={e => setCustom(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && custom) { pick(custom.trim()); setCustom(''); } }}
          />
          <Button size="sm" variant="outline" className="h-8 px-2 text-xs" disabled={!custom.trim()}
            onClick={() => { pick(custom.trim()); setCustom(''); }}>
            Use
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

type PageConfig = AdminGetPageConfigsOutputType['configs'][0];
type PageField = AdminGetPageFieldsOutputType['fields'][0];

const BUILTIN_PAGES = [
  { name: 'Home', slug: 'home', path: '/', icon: '🏠' },
  { name: 'BBB Registration', slug: 'register', path: '/register', icon: '📝' },
  { name: 'Members Directory', slug: 'members', path: '/members', icon: '👥' },
  { name: 'Stories', slug: 'stories', path: '/stories', icon: '📖' },
  { name: 'Gallery', slug: 'media', path: '/media', icon: '🖼️' },
  { name: 'Events', slug: 'events', path: '/events', icon: '📅' },
  { name: 'Announcements', slug: 'announcements', path: '/announcements', icon: '📢' },
  { name: 'My Submissions', slug: 'my-submissions', path: '/my-submissions', icon: '📋' },
  { name: 'My Profile', slug: 'profile', path: '/profile', icon: '👤' },
  { name: 'Community Rules', slug: 'community-rules', path: '/community-rules', icon: '📜' },
  { name: 'My Social Profiles', slug: 'influencer', path: '/influencer', icon: '🌟' },
  { name: 'Social Profiles Directory', slug: 'influencers', path: '/influencers', icon: '💫' },
  { name: 'Volunteer Dashboard', slug: 'volunteer', path: '/volunteer', icon: '🤝' },
  { name: 'Forms', slug: 'forms', path: '/forms', icon: '📃' },
  { name: 'Sports Arena', slug: 'sports', path: '/sports', icon: '🏆' },
  { name: 'Sports Organiser', slug: 'sports-organise', path: '/sports/organise', icon: '🏅' },
];

const FIELD_TYPES = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'date', label: 'Date' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'link', label: '🔗 Link / URL' },
  { value: 'upload_audio_video', label: '🎵 Upload Audio / Video' },
  { value: 'upload_screenshots', label: '📷 Upload Screenshots' },
];

// ─── Field Form Dialog ────────────────────────────────────────────────────────
function FieldFormDialog({ pageId, initial, nextOrder, onSave, onClose }: {
  pageId: string; initial?: PageField; nextOrder: number;
  onSave: () => void; onClose: () => void;
}) {
  const [label, setLabel] = useState(initial?.fieldLabel ?? '');
  const [type, setType] = useState(initial?.fieldType ?? 'short_text');
  const [placeholder, setPlaceholder] = useState(initial?.placeholder ?? '');
  const [options, setOptions] = useState((initial?.options ?? []).join('\n'));
  const [required, setRequired] = useState(initial?.required ?? false);
  const [saving, setSaving] = useState(false);

  const toKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  const handle = async () => {
    if (!label.trim()) { toast.error('Field label is required'); return; }
    setSaving(true);
    try {
      await adminSavePageField({
        id: initial?.id, pageId,
        fieldLabel: label.trim(),
        fieldKey: initial?.fieldKey || toKey(label.trim()),
        fieldType: type,
        placeholder: placeholder.trim() || undefined,
        options: type === 'dropdown' ? options.split('\n').map(o => o.trim()).filter(Boolean) : [],
        required,
        sortOrder: initial?.sortOrder ?? nextOrder,
      });
      toast.success(initial ? 'Field updated' : 'Field added');
      onSave(); onClose();
    } catch { toast.error('Failed to save field'); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>{initial ? 'Edit Field' : 'Add Field'}</DialogTitle></DialogHeader>
        <div className="space-y-3 pt-1">
          <div>
            <label className="text-xs font-medium mb-1 block text-muted-foreground uppercase tracking-wide">Field Label *</label>
            <Input placeholder="e.g. Full Name, Availability" value={label} onChange={e => setLabel(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block text-muted-foreground uppercase tracking-wide">Field Type</label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {type === 'upload_audio_video' && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
              🎵 Members can upload audio (MP3, WAV, OGG) or video (MP4, WebM, MOV) files up to 25 MB directly on this page. All uploads from role-matched members will be visible in a shared gallery below the form.
            </div>
          )}
          {type === 'upload_screenshots' && (
            <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-700">
              📷 Members can upload image screenshots (PNG, JPG, GIF, WebP) up to 10 MB each, with up to 10 images per submission. Thumbnails are shown in a grid inside the submission.
            </div>
          )}
          {type !== 'checkbox' && type !== 'dropdown' && type !== 'upload_audio_video' && (
            <div>
              <label className="text-xs font-medium mb-1 block text-muted-foreground uppercase tracking-wide">Placeholder</label>
              <Input placeholder="e.g. Enter your answer…" value={placeholder} onChange={e => setPlaceholder(e.target.value)} />
            </div>
          )}
          {type === 'dropdown' && (
            <div>
              <label className="text-xs font-medium mb-1 block text-muted-foreground uppercase tracking-wide">Options (one per line)</label>
              <Textarea placeholder={"Option 1\nOption 2\nOption 3"} value={options} onChange={e => setOptions(e.target.value)} rows={4} className="resize-none text-sm" />
            </div>
          )}
          <div className="flex items-center gap-2">
            <Checkbox id="req" checked={required} onCheckedChange={v => setRequired(!!v)} />
            <label htmlFor="req" className="text-sm cursor-pointer">Required field</label>
          </div>
          <div className="flex gap-2 pt-1">
            <Button className="flex-1" onClick={handle} disabled={saving}>{saving ? 'Saving…' : (initial ? 'Update' : 'Add Field')}</Button>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Field Manager Dialog ─────────────────────────────────────────────────────
function FieldManagerDialog({ page, onClose, onRefresh }: { page: PageConfig; onClose: () => void; onRefresh: () => void }) {
  const [fields, setFields] = useState<PageField[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingField, setEditingField] = useState<PageField | null | 'new'>(null);
  const [deletingField, setDeletingField] = useState<PageField | null>(null);

  const loadFields = useCallback(async () => {
    setLoading(true);
    try { const d = await adminGetPageFields({ pageId: page.id }); setFields(d.fields); }
    catch { toast.error('Failed to load fields'); }
    finally { setLoading(false); }
  }, [page.id]);

  useEffect(() => { loadFields(); }, [loadFields]);

  const handleDeleteField = async () => {
    if (!deletingField) return;
    try { await adminDeletePageField({ id: deletingField.id }); toast.success('Field deleted'); loadFields(); }
    catch { toast.error('Failed to delete'); }
    setDeletingField(null);
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span>{page.icon}</span> {page.pageName} — Page Controls
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          Manage form fields and media for <code className="bg-muted px-1 rounded">/pages/{page.slug}</code>
        </p>
        <Tabs defaultValue="fields">
          <TabsList className="w-full">
            <TabsTrigger value="fields" className="flex-1 gap-1.5"><Settings size={13} />Form Fields</TabsTrigger>
            <TabsTrigger value="media" className="flex-1 gap-1.5"><Music2 size={13} />Audio / Video</TabsTrigger>
          </TabsList>
          <TabsContent value="fields" className="space-y-2 mt-3">
            {loading ? <Skeleton className="h-20 rounded-xl" /> : fields.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-border rounded-xl text-muted-foreground text-sm">No fields yet. Add fields to build your custom form.</div>
            ) : fields.map(f => (
              <div key={f.id} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card">
                <GripVertical size={14} className="text-muted-foreground/40 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{f.fieldLabel}</span>
                    {f.required && <span className="text-xs text-destructive">*required</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">{FIELD_TYPES.find(t => t.value === f.fieldType)?.label ?? f.fieldType}</span>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingField(f)}><Pencil size={12} /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setDeletingField(f)}><Trash2 size={12} /></Button>
                </div>
              </div>
            ))}
            <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={() => setEditingField('new')}>
              <Plus size={13} /> Add Field
            </Button>
          </TabsContent>
          <TabsContent value="media" className="mt-3">
            <PageMediaManager page={page} onSaved={() => { onRefresh(); }} />
          </TabsContent>
        </Tabs>
        {editingField !== null && (
          <FieldFormDialog
            pageId={page.id}
            initial={editingField === 'new' ? undefined : editingField}
            nextOrder={fields.length}
            onSave={loadFields}
            onClose={() => setEditingField(null)}
          />
        )}
        <AlertDialog open={!!deletingField} onOpenChange={o => !o && setDeletingField(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Delete field "{deletingField?.fieldLabel}"?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteField} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}

// ─── Custom Page Form Dialog ──────────────────────────────────────────────────

const LAYOUTS = [
  { value: 'member_directory', label: 'Member Directory', desc: 'Members list + content panel', icon: '👥' },
  { value: 'default',    label: 'Default',     desc: 'Single column, centered', icon: '▭' },
  { value: 'two_column', label: 'Two Column',   desc: 'Side-by-side fields',     icon: '⊟' },
  { value: 'card_grid',  label: 'Card Grid',    desc: 'Each field in a card',    icon: '⊞' },
  { value: 'hero',       label: 'Hero Banner',  desc: 'Large header + form',     icon: '⬚' },
  { value: 'minimal',    label: 'Minimal',      desc: 'Clean, no borders',       icon: '—' },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-widest mb-2.5">{children}</p>;
}

function CustomPageDialog({ initial, allRoles, onSave, onClose }: {
  initial?: PageConfig; allRoles: string[];
  onSave: () => void; onClose: () => void;
}) {
  const [pageName, setPageName] = useState(initial?.pageName ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? '📄');
  const [allowedRoles, setAllowedRoles] = useState<string[]>(initial?.allowedRoles ?? []);
  const [layout, setLayout] = useState(initial?.layout ?? 'default');
  const [active, setActive] = useState(initial?.active ?? true);
  const [saving, setSaving] = useState(false);

  const toSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const toggleRole = (r: string) => setAllowedRoles(prev => prev.includes(r) ? prev.filter(x => x !== r) : [...prev, r]);

  const handle = async () => {
    if (!pageName.trim()) { toast.error('Page name is required'); return; }
    if (!slug.trim()) { toast.error('URL slug is required'); return; }
    setSaving(true);
    try {
      await adminSavePageConfig({
        id: initial?.id, pageName: pageName.trim(), slug: slug.trim(),
        description: description.trim() || undefined, icon, allowedRoles,
        isCustomPage: true, active, sortOrder: initial?.sortOrder, layout,
      });
      toast.success(initial ? 'Page updated!' : 'Custom page created!');
      onSave(); onClose();
    } catch { toast.error('Failed to save page'); }
    finally { setSaving(false); }
  };

  const roles = ['Public', 'Member', ...allRoles.filter(r => r !== 'Admin' && r !== 'Member')];

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      {/* Wide on desktop, near-full on mobile, scrollable */}
      <DialogContent className="w-[96vw] max-w-[96vw] sm:max-w-xl md:max-w-2xl max-h-[92vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl">

        {/* ── Sticky header ── */}
        <DialogHeader className="flex-row items-start gap-4 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex-1 min-w-0">
            <DialogTitle className="text-xl font-bold leading-tight">
              {initial ? 'Edit Custom Page' : 'Create Custom Page'}
            </DialogTitle>
            <p className="text-sm text-muted-foreground mt-1 leading-snug">
              Set up your page details, layout style, and who can access it.
            </p>
          </div>
        </DialogHeader>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-7">

          {/* Basic Info */}
          <section>
            <SectionLabel>Basic Info</SectionLabel>
            <div className="space-y-4">
              {/* Icon + Name row */}
              <div className="flex gap-3 items-end">
                <div className="shrink-0">
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Icon</p>
                  <EmojiPickerPopover value={icon} onChange={setIcon} />
                </div>
                <div className="flex-1 min-w-0">
                  <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                    Page Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    placeholder="e.g. Volunteer Hub, Music Circle"
                    value={pageName}
                    onChange={e => { setPageName(e.target.value); if (!initial) setSlug(toSlug(e.target.value)); }}
                    className="h-10"
                  />
                </div>
              </div>

              {/* URL slug */}
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">
                  URL Slug <span className="text-destructive">*</span>
                </label>
                <div className="flex items-stretch rounded-lg border border-border overflow-hidden focus-within:ring-2 focus-within:ring-primary/30">
                  <span className="flex items-center px-3 text-sm text-muted-foreground bg-muted/60 border-r border-border whitespace-nowrap font-mono select-none">
                    /pages/
                  </span>
                  <Input
                    placeholder="volunteer-hub"
                    value={slug}
                    onChange={e => setSlug(toSlug(e.target.value))}
                    className="border-0 rounded-none focus-visible:ring-0 h-10 font-mono text-sm flex-1 bg-transparent"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Page will be accessible at <span className="font-mono">/pages/{slug || 'your-slug'}</span>
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1.5">Description</label>
                <Textarea
                  placeholder="Briefly describe what this page is for…"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  rows={2}
                  className="resize-none text-sm"
                />
              </div>
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Layout */}
          <section>
            <div className="flex items-start justify-between mb-1">
              <SectionLabel>Page Layout</SectionLabel>
            </div>
            <p className="text-xs text-muted-foreground mb-3 -mt-1">
              Background graphics auto-generate from keywords in the page title.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {LAYOUTS.map(l => (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => setLayout(l.value)}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all ${
                    layout === l.value
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/20 shadow-sm'
                      : 'border-border hover:border-muted-foreground/30 hover:bg-muted/40'
                  }`}
                >
                  <span className="text-xl leading-none shrink-0 mt-0.5">{l.icon}</span>
                  <div className="min-w-0">
                    <p className={`text-xs font-semibold leading-tight ${layout === l.value ? 'text-primary' : 'text-foreground'}`}>
                      {l.label}
                    </p>
                    <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{l.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Access */}
          <section>
            <SectionLabel>Who Can Access?</SectionLabel>

            {/* Admin lock badge */}
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/30 bg-primary/5 mb-3.5">
              <span className="text-xl shrink-0">🔐</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-primary leading-tight">Admin — Always has access</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                  Admins can access every custom page by default. This cannot be changed.
                </p>
              </div>
              <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20 shrink-0">
                ✓ Always
              </span>
            </div>

            {/* Role chips */}
            <div className="flex flex-wrap gap-2">
              {roles.map(r => (
                <label
                  key={r}
                  className={`flex items-center gap-2 text-sm px-3.5 py-2 rounded-xl border cursor-pointer transition-all select-none ${
                    allowedRoles.includes(r)
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-card border-border hover:border-muted-foreground/30 hover:bg-muted/40'
                  }`}
                >
                  <Checkbox
                    checked={allowedRoles.includes(r)}
                    onCheckedChange={() => toggleRole(r)}
                    className="data-[state=checked]:bg-transparent data-[state=checked]:border-current w-3.5 h-3.5"
                  />
                  {r}
                </label>
              ))}
            </div>

            <div className="mt-3 space-y-1 text-xs text-muted-foreground">
              <p>🌐 <strong>Public</strong> — everyone, including non-logged-in visitors</p>
              <p>✅ Select <strong>multiple roles</strong> — any matched role grants access</p>
              {allowedRoles.length === 0 && (
                <div className="mt-2 flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-700 rounded-lg px-3 py-2.5 font-medium">
                  <span className="shrink-0">⚠️</span>
                  <span>No roles selected — only Admins will be able to access this page.</span>
                </div>
              )}
            </div>
          </section>

          <div className="border-t border-border" />

          {/* Active toggle */}
          <section>
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3.5">
              <div>
                <p className="text-sm font-semibold">Page Active</p>
                <p className="text-xs text-muted-foreground mt-0.5">Visible and accessible to members with the right role</p>
              </div>
              <Switch checked={active} onCheckedChange={setActive} />
            </div>
          </section>

        </div>

        {/* ── Sticky footer ── */}
        <div className="flex items-center justify-end gap-3 px-5 sm:px-7 py-4 border-t border-border bg-card/80 backdrop-blur-sm shrink-0">
          <Button variant="outline" onClick={onClose} className="min-w-[90px]">Cancel</Button>
          <Button onClick={handle} disabled={saving} className="min-w-[130px]">
            {saving ? 'Saving…' : (initial ? 'Update Page' : 'Create Page')}
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}

// ─── Page Visibility Tab ──────────────────────────────────────────────────────

const ROLE_INFO: Record<string, { label: string; desc: string; color: string }> = {
  Public: { label: 'Public', desc: 'Everyone (incl. non-logged-in)', color: 'bg-primary/10 text-primary border-primary/30' },
  Member: { label: 'Member', desc: 'Logged-in members',              color: 'bg-muted text-foreground border-border' },
};

function RoleToggle({ role, checked, onChange }: { role: string; checked: boolean; onChange: () => void }) {
  const info = ROLE_INFO[role];
  return (
    <button onClick={onChange}
      className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-all ${
        checked
          ? (info?.color ?? 'bg-primary/10 text-primary border-primary/30')
          : 'bg-muted/20 text-muted-foreground border-border hover:bg-muted/50'
      }`}>
      {checked ? '✓ ' : ''}{role}
    </button>
  );
}

function PageVisibilityTab({ configs, customRoles, onRefresh }: {
  configs: PageConfig[]; customRoles: string[]; onRefresh: () => void;
}) {
  const roles = ['Public', 'Member', ...customRoles];
  const [localRoles, setLocalRoles] = useState<Record<string, string[]>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const m: Record<string, string[]> = {};
    for (const page of BUILTIN_PAGES) {
      const cfg = configs.find(c => c.slug === page.slug && !c.isCustomPage);
      m[page.slug] = cfg?.allowedRoles ?? ['Admin', 'Member'];
    }
    setLocalRoles(m);
  }, [configs]);

  const toggle = (slug: string, role: string) => {
    setLocalRoles(prev => {
      const cur = prev[slug] ?? ['Admin', 'Member'];
      return { ...prev, [slug]: cur.includes(role) ? cur.filter(r => r !== role) : [...cur, role] };
    });
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      await Promise.all(BUILTIN_PAGES.map(page => {
        const existing = configs.find(c => c.slug === page.slug && !c.isCustomPage);
        const allowed = Array.from(new Set(['Admin', ...(localRoles[page.slug] ?? ['Member'])]));
        return adminSavePageConfig({ id: existing?.id, pageName: page.name, slug: page.slug, allowedRoles: allowed, isCustomPage: false, active: true, icon: page.icon });
      }));
      toast.success('Page visibility saved!');
      onRefresh();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const getChecked = (slug: string) => localRoles[slug] ?? ['Admin', 'Member'];

  return (
    <div>
      <p className="text-sm text-muted-foreground mb-1">Control which roles can see each page. <strong>Admin</strong> always has access.</p>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-4">
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-primary/20 border border-primary/40" />Public = everyone including non-logged-in</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-muted border border-border" />Member = logged-in members only</span>
      </div>

      {/* Mobile card layout */}
      <div className="space-y-2 md:hidden mb-4">
        {BUILTIN_PAGES.map(page => (
          <div key={page.slug} className="rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-center gap-2.5 mb-3">
              <span className="text-lg leading-none">{page.icon}</span>
              <div className="min-w-0">
                <p className="font-medium text-sm leading-tight">{page.name}</p>
                <p className="text-xs text-muted-foreground">{page.path}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {roles.map(r => (
                <RoleToggle key={r} role={r} checked={getChecked(page.slug).includes(r)} onChange={() => toggle(page.slug, r)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table layout */}
      <div className="hidden md:block rounded-xl border border-border overflow-x-auto mb-4 bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-foreground text-xs uppercase tracking-wide">Page</th>
              {roles.map(r => (
                <th key={r} className="px-3 py-3 text-center font-semibold text-foreground text-xs uppercase tracking-wide min-w-[100px]">
                  <span>{r}</span>
                  {ROLE_INFO[r] && <p className="text-[10px] font-normal text-muted-foreground/70 mt-0.5 whitespace-nowrap">{ROLE_INFO[r].desc}</p>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BUILTIN_PAGES.map((page, i) => (
              <tr key={page.slug} className={`border-t border-border ${i % 2 !== 0 ? 'bg-muted/20' : 'bg-card'}`}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span>{page.icon}</span>
                    <div>
                      <p className="font-medium">{page.name}</p>
                      <p className="text-xs text-muted-foreground">{page.path}</p>
                    </div>
                  </div>
                </td>
                {roles.map(r => (
                  <td key={r} className="px-3 py-3 text-center">
                    <Checkbox checked={getChecked(page.slug).includes(r)} onCheckedChange={() => toggle(page.slug, r)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Button onClick={saveAll} disabled={saving}>{saving ? 'Saving…' : 'Save Visibility Settings'}</Button>
    </div>
  );
}

// ─── Custom Pages Tab ─────────────────────────────────────────────────────────

function CopyLinkButton({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/pages/${slug}`;
  const handleCopy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} title="Copy page link"
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors px-1.5 py-0.5 rounded border border-border hover:border-primary/40 bg-muted/30 hover:bg-primary/5">
      {copied ? <Check size={10} className="text-green-600" /> : <Copy size={10} />}
      {copied ? 'Copied!' : 'Copy link'}
    </button>
  );
}

function CustomPagesTab({ configs, customRoles, onRefresh }: {
  configs: PageConfig[]; customRoles: string[]; onRefresh: () => void;
}) {
  const customPages = configs.filter(c => c.isCustomPage);
  const [editing, setEditing] = useState<PageConfig | null | 'new'>(null);
  const [managingFields, setManagingFields] = useState<PageConfig | null>(null);
  const [deleting, setDeleting] = useState<PageConfig | null>(null);

  const handleDelete = async () => {
    if (!deleting) return;
    try { await adminDeletePageConfig({ id: deleting.id }); toast.success('Page deleted'); onRefresh(); }
    catch { toast.error('Failed to delete'); }
    setDeleting(null);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">{customPages.length} custom page{customPages.length !== 1 ? 's' : ''}</p>
        <Button size="sm" onClick={() => setEditing('new')}><Plus size={14} className="mr-1.5" />Create Custom Page</Button>
      </div>
      {customPages.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
          <FileText size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No custom pages yet</p>
          <p className="text-sm mt-1">Create role-specific pages with custom form fields</p>
        </div>
      ) : (
        <div className="space-y-3">
          {customPages.map(p => (
            <div key={p.id} className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card">
              <span className="text-2xl shrink-0">{p.icon ?? '📄'}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-semibold">{p.pageName}</p>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full font-mono">/pages/{p.slug}</span>
                  <CopyLinkButton slug={p.slug} />
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${p.active ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-muted text-muted-foreground border border-border'}`}>
                    {p.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                {p.description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{p.description}</p>}
                <div className="flex gap-1 mt-1.5 flex-wrap items-center">
                  <span className="text-xs px-1.5 py-0.5 bg-primary/10 text-primary rounded font-medium border border-primary/20">🔐 Admin</span>
                  {p.allowedRoles.length === 0
                    ? <span className="text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded border border-amber-200">Admin only</span>
                    : p.allowedRoles.map(r => <span key={r} className="text-xs px-1.5 py-0.5 bg-muted text-foreground rounded border border-border">{r}</span>)
                  }
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <Button variant="ghost" size="icon" className="h-8 w-8" title="Manage fields" onClick={() => setManagingFields(p)}><Settings size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-8 w-8" title="Edit page" onClick={() => setEditing(p)}><Pencil size={14} /></Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" title="Delete" onClick={() => setDeleting(p)}><Trash2 size={14} /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing !== null && (
        <CustomPageDialog initial={editing === 'new' ? undefined : editing} allRoles={customRoles} onSave={onRefresh} onClose={() => setEditing(null)} />
      )}
      {managingFields && <FieldManagerDialog page={managingFields} onClose={() => setManagingFields(null)} onRefresh={onRefresh} />}
      <AlertDialog open={!!deleting} onOpenChange={o => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete page "{deleting?.pageName}"?</AlertDialogTitle>
            <AlertDialogDescription>The page and all its fields will be permanently deleted.</AlertDialogDescription>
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

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PageAccessPanel() {
  const [configs, setConfigs] = useState<PageConfig[]>([]);
  const [customRoles, setCustomRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [pageData, rolesData] = await Promise.all([adminGetPageConfigs({}), adminGetRoles({})]);
      setConfigs(pageData.configs);
      setCustomRoles(rolesData.roles.map(r => r.name));
    } catch { toast.error('Failed to load page configs'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;

  return (
    <Tabs defaultValue="visibility">
      <TabsList className="mb-4">
        <TabsTrigger value="visibility" className="gap-1.5"><Eye size={14} />Page Visibility</TabsTrigger>
        <TabsTrigger value="custom" className="gap-1.5"><LayoutGrid size={14} />Custom Pages</TabsTrigger>
      </TabsList>
      <TabsContent value="visibility">
        <PageVisibilityTab configs={configs} customRoles={customRoles} onRefresh={load} />
      </TabsContent>
      <TabsContent value="custom">
        <CustomPagesTab configs={configs} customRoles={customRoles} onRefresh={load} />
      </TabsContent>
    </Tabs>
  );
}
