import { useEffect, useState } from 'react';
import { adminGetFormFields, adminSaveFormField, adminDeleteFormField } from 'zite-endpoints-sdk';
import type { AdminGetFormFieldsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Pencil, Trash2, GripVertical, ChevronUp, ChevronDown, Eye, EyeOff, Lock } from 'lucide-react';
import { toast } from 'sonner';

type FormField = AdminGetFormFieldsOutputType['fields'][0];

const FIELD_TYPES = [
  { value: 'Short Text', label: '📝 Short Text' },
  { value: 'Email', label: '📧 Email' },
  { value: 'Phone', label: '📞 Phone' },
  { value: 'Date', label: '📅 Date' },
  { value: 'Long Text', label: '📄 Long Text' },
  { value: 'Dropdown Select', label: '🔽 Dropdown Select' },
  { value: 'Multi Select', label: '☑️ Multi Select' },
];

const typeColor: Record<string, string> = {
  'Short Text': 'bg-blue-100 text-blue-700',
  'Email': 'bg-sky-100 text-sky-700',
  'Phone': 'bg-teal-100 text-teal-700',
  'Date': 'bg-purple-100 text-purple-700',
  'Long Text': 'bg-orange-100 text-orange-700',
  'Dropdown Select': 'bg-green-100 text-green-700',
  'Multi Select': 'bg-emerald-100 text-emerald-700',
};

const BLANK_FIELD = { fieldLabel: '', fieldKey: '', fieldType: 'Short Text', placeholder: '', options: '', required: false, active: true, isCore: false, sortOrder: 99 };

export default function FormBuilderPanel() {
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<FormField> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetFormFields({});
      setFields(res.fields);
    } catch { toast.error('Failed to load form fields'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const toggleActive = async (field: FormField) => {
    try {
      await adminSaveFormField({ ...field, fieldLabel: field.fieldLabel ?? '', fieldKey: field.fieldKey ?? '', fieldType: field.fieldType ?? 'Short Text', active: !field.active });
      setFields(prev => prev.map(f => f.id === field.id ? { ...f, active: !f.active } : f));
    } catch { toast.error('Failed to update field'); }
  };

  const moveField = async (index: number, dir: -1 | 1) => {
    const newFields = [...fields];
    const target = index + dir;
    if (target < 0 || target >= newFields.length) return;
    [newFields[index], newFields[target]] = [newFields[target], newFields[index]];
    // Assign new sort orders
    const updated = newFields.map((f, i) => ({ ...f, sortOrder: i + 1 }));
    setFields(updated);
    // Save updated sort orders
    await Promise.all(updated.map(f => adminSaveFormField({ ...f, fieldLabel: f.fieldLabel ?? '', fieldKey: f.fieldKey ?? '', fieldType: f.fieldType ?? 'Short Text' })));
  };

  const openNew = () => setEditing({ ...BLANK_FIELD });
  const openEdit = (f: FormField) => setEditing({ ...f });

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.fieldLabel?.trim()) { toast.error('Field label is required'); return; }
    if (!editing.fieldKey?.trim()) { toast.error('Field key is required'); return; }
    setSaving(true);
    try {
      await adminSaveFormField({
        id: editing.id,
        fieldLabel: editing.fieldLabel!,
        fieldKey: editing.fieldKey!,
        fieldType: editing.fieldType ?? 'Short Text',
        placeholder: editing.placeholder,
        options: editing.options,
        required: editing.required,
        active: editing.active ?? true,
        isCore: editing.isCore ?? false,
        sortOrder: editing.sortOrder ?? fields.length + 1,
      });
      toast.success(editing.id ? 'Field updated!' : 'Field added!');
      setEditing(null);
      load();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Save failed');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteFormField({ id });
      setFields(prev => prev.filter(f => f.id !== id));
      toast.success('Field deleted');
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : 'Delete failed'); }
  };

  const autoKey = (label: string) =>
    label.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ +(.)/g, (_, c) => c.toUpperCase()).replace(/ /g, '');

  const needsOptions = (type?: string) => type === 'Dropdown Select' || type === 'Multi Select';

  if (loading) return <div className="space-y-3">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">{fields.length} field{fields.length !== 1 ? 's' : ''} · {fields.filter(f => f.active).length} active</p>
        <Button size="sm" onClick={openNew}><Plus size={14} className="mr-1" />Add Field</Button>
      </div>

      {/* Live Preview Banner */}
      <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20 text-sm text-primary flex items-center gap-2">
        <Eye size={15} />
        Active fields below appear on the public registration form in this order.
      </div>

      <div className="space-y-2">
        {fields.map((field, index) => (
          <div key={field.id}
            className={`flex items-center gap-3 border rounded-xl px-4 py-3 transition-all ${field.active ? 'bg-card border-border' : 'bg-muted/30 border-dashed border-border opacity-60'}`}>
            {/* Drag handle (visual only) */}
            <div className="flex flex-col gap-0.5 text-muted-foreground/40">
              <ChevronUp size={14} className="cursor-pointer hover:text-foreground transition-colors" onClick={() => moveField(index, -1)} />
              <ChevronDown size={14} className="cursor-pointer hover:text-foreground transition-colors" onClick={() => moveField(index, 1)} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-sm">{field.fieldLabel ?? '—'}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeColor[field.fieldType ?? ''] ?? 'bg-muted text-muted-foreground'}`}>
                  {field.fieldType}
                </span>
                {field.required && <Badge variant="outline" className="text-xs">Required</Badge>}
                {field.isCore && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Lock size={11} />Core</span>}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                key: <code className="bg-muted px-1 rounded">{field.fieldKey}</code>
                {field.placeholder && <span className="ml-2">· {field.placeholder}</span>}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                {field.active ? <Eye size={13} className="text-primary" /> : <EyeOff size={13} className="text-muted-foreground" />}
                <Switch checked={!!field.active} onCheckedChange={() => toggleActive(field)} />
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(field)}>
                <Pencil size={14} />
              </Button>
              {!field.isCore && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                      <Trash2 size={14} />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete "{field.fieldLabel}"?</AlertDialogTitle>
                      <AlertDialogDescription>This field will be removed from the registration form permanently.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => handleDelete(field.id)}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Edit / Create Dialog */}
      <Dialog open={!!editing} onOpenChange={open => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Edit Field' : 'Add New Field'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Field Label <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Emergency Contact"
                value={editing?.fieldLabel ?? ''}
                onChange={e => {
                  const label = e.target.value;
                  setEditing(f => ({ ...f, fieldLabel: label, fieldKey: f?.id ? f.fieldKey : autoKey(label) }));
                }} />
            </div>

            <div className="space-y-1.5">
              <Label>Field Key <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. emergencyContact"
                value={editing?.fieldKey ?? ''}
                disabled={!!editing?.isCore}
                onChange={e => setEditing(f => ({ ...f, fieldKey: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Unique identifier. Auto-generated from label.</p>
            </div>

            <div className="space-y-1.5">
              <Label>Field Type</Label>
              <Select value={editing?.fieldType ?? 'Short Text'}
                onValueChange={v => setEditing(f => ({ ...f, fieldType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Placeholder Text</Label>
              <Input placeholder="Hint text shown inside the input..."
                value={editing?.placeholder ?? ''}
                onChange={e => setEditing(f => ({ ...f, placeholder: e.target.value }))} />
            </div>

            {needsOptions(editing?.fieldType) && (
              <div className="space-y-1.5">
                <Label>Options <span className="text-destructive">*</span></Label>
                <Textarea placeholder="Option 1, Option 2, Option 3"
                  value={editing?.options ?? ''}
                  rows={3}
                  onChange={e => setEditing(f => ({ ...f, options: e.target.value }))} />
                <p className="text-xs text-muted-foreground">Comma-separated list of choices.</p>
              </div>
            )}

            <div className="flex items-center justify-between border rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-medium">Required field</p>
                <p className="text-xs text-muted-foreground">Users must fill this in to submit</p>
              </div>
              <Switch
                checked={!!editing?.required}
                onCheckedChange={v => setEditing(f => ({ ...f, required: v }))} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editing?.id ? 'Save Changes' : 'Add Field'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
