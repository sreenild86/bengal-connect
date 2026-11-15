import SportAudienceEditor from './SportAudienceEditor';
import { useEffect, useState } from 'react';
import { adminGetForms, adminSaveForm, adminDeleteForm, adminGetFormFields, adminSaveFormField, adminDeleteFormField, adminGetEvents } from 'zitejs/api';
import type { AdminGetFormsOutputType, AdminGetFormFieldsOutputType, AdminGetEventsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import { Switch } from '@project/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@project/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@project/components/ui/alert-dialog';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import { Plus, Pencil, Trash2, ChevronUp, ChevronDown, Eye, EyeOff, Lock, ClipboardList, Users, CalendarDays, Puzzle, Globe, LogIn, FileX, Link2, Check, GitBranch, X, Trophy } from 'lucide-react';
import { toast } from 'sonner';
import FormPaymentSettings from './FormPaymentSettings';
import FormPaymentPanel from './FormPaymentPanel';

type AppForm = AdminGetFormsOutputType['forms'][0];
type FormField = AdminGetFormFieldsOutputType['fields'][0];
type EventItem = AdminGetEventsOutputType['events'][0];
type Visibility = 'Public' | 'Members Only' | 'Draft';

interface FieldCondition {
  fieldKey: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'is_filled' | 'is_empty';
  value: string;
}

const OPERATORS: { value: FieldCondition['operator']; label: string; needsValue: boolean }[] = [
  { value: 'equals',     label: 'is exactly',   needsValue: true  },
  { value: 'not_equals', label: 'is not',        needsValue: true  },
  { value: 'contains',   label: 'contains',      needsValue: true  },
  { value: 'is_filled',  label: 'has any value', needsValue: false },
  { value: 'is_empty',   label: 'is empty',      needsValue: false },
];

function parseCondition(raw?: string | null): FieldCondition | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as FieldCondition; } catch { return null; }
}
function serializeCondition(c: FieldCondition | null): string {
  return c ? JSON.stringify(c) : '';
}

const FIELD_TYPES = [
  { value: 'Short Text', label: '📝 Short Text' },
  { value: 'Email', label: '📧 Email' },
  { value: 'Phone', label: '📞 Phone' },
  { value: 'Date', label: '📅 Date' },
  { value: 'Long Text', label: '📄 Long Text' },
  { value: 'Number', label: '🔢 Number' },
  { value: 'Dropdown Select', label: '🔽 Dropdown Select' },
  { value: 'Multi Select', label: '☑️ Multi Select' },
  { value: 'Radio Select', label: '🔘 Radio Select (Single Choice)' },
  { value: 'Member Multi Select', label: '👥 Member Multi-Select (from member list)' },
  { value: 'Upload Screenshot', label: '🖼️ Upload Screenshot' },
  { value: 'Upload Audio/Video', label: '🎵 Upload Audio / Video' },
];

const typeColor: Record<string, string> = {
  'Short Text': 'bg-blue-100 text-blue-700',
  'Email': 'bg-sky-100 text-sky-700',
  'Phone': 'bg-teal-100 text-teal-700',
  'Date': 'bg-purple-100 text-purple-700',
  'Long Text': 'bg-orange-100 text-orange-700',
  'Number': 'bg-yellow-100 text-yellow-700',
  'Dropdown Select': 'bg-green-100 text-green-700',
  'Multi Select': 'bg-emerald-100 text-emerald-700',
  'Radio Select': 'bg-violet-100 text-violet-700',
  'Member Multi Select': 'bg-pink-100 text-pink-700',
  'Upload Screenshot': 'bg-rose-100 text-rose-700',
  'Upload Audio/Video': 'bg-amber-100 text-amber-700',
};

const formTypeIcon: Record<string, React.ReactNode> = {
  'Member Registration': <Users size={14} />,
  'Event Registration': <CalendarDays size={14} />,
  'Custom': <Puzzle size={14} />,
  'Tournament Registration': <Trophy size={14} />,
  'Team Owner Registration': <Trophy size={14} />,
};

const VISIBILITY_CONFIG: Record<Visibility, { icon: React.ReactNode; label: string; badgeClass: string; description: string }> = {
  'Public':       { icon: <Globe size={14} />, label: 'Public',       badgeClass: 'bg-green-100 text-green-700 border-green-200', description: 'Anyone on the internet can see and submit this form' },
  'Members Only': { icon: <LogIn size={14} />, label: 'Members Only', badgeClass: 'bg-blue-100 text-blue-700 border-blue-200',  description: 'Only logged-in members can see and submit this form' },
  'Draft':        { icon: <FileX size={14} />, label: 'Draft',        badgeClass: 'bg-muted text-muted-foreground border-border', description: 'Form is hidden from everyone — only visible to admins' },
};

const BLANK_FIELD = { fieldLabel: '', fieldKey: '', fieldType: 'Short Text', placeholder: '', options: '', required: false, active: true, isCore: false, sortOrder: 99, condition: '' };

/* ── Condition editor sub-component ── */
function ConditionEditor({ condition, onChange, otherFields }: {
  condition: FieldCondition | null;
  onChange: (c: FieldCondition | null) => void;
  otherFields: FormField[];
}) {
  const enabled = condition !== null;
  const op = OPERATORS.find(o => o.value === condition?.operator) ?? OPERATORS[0];

  const toggle = (on: boolean) => {
    onChange(on ? { fieldKey: otherFields[0]?.fieldKey ?? '', operator: 'equals', value: '' } : null);
  };

  return (
    <div className="rounded-xl border border-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-muted/30">
        <div className="flex items-center gap-2">
          <GitBranch size={14} className="text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">Conditional display</p>
            <p className="text-xs text-muted-foreground">Only show this field when a condition is met</p>
          </div>
        </div>
        <Switch checked={enabled} onCheckedChange={toggle} disabled={otherFields.length === 0} />
      </div>

      {enabled && condition && (
        <div className="p-4 space-y-3 border-t border-border bg-card">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Show this field when…</p>

          {/* Field picker */}
          <div className="space-y-1">
            <Label className="text-xs">Field</Label>
            <Select value={condition.fieldKey} onValueChange={v => onChange({ ...condition, fieldKey: v })}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select a field…" /></SelectTrigger>
              <SelectContent>
                {otherFields.map(f => (
                  <SelectItem key={f.id} value={f.fieldKey ?? f.id}>
                    {f.fieldLabel ?? f.fieldKey}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Operator picker */}
          <div className="space-y-1">
            <Label className="text-xs">Condition</Label>
            <Select value={condition.operator} onValueChange={v => onChange({ ...condition, operator: v as FieldCondition['operator'], value: '' })}>
              <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {OPERATORS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Value input (hidden for is_filled / is_empty) */}
          {op.needsValue && (
            <div className="space-y-1">
              <Label className="text-xs">Value</Label>
              {/* If the watched field has options, show a dropdown; otherwise free-text */}
              {(() => {
                const watched = otherFields.find(f => f.fieldKey === condition.fieldKey);
                const opts = (watched?.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
                return opts.length > 0 ? (
                  <Select value={condition.value} onValueChange={v => onChange({ ...condition, value: v })}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select value…" /></SelectTrigger>
                    <SelectContent>{opts.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  <Input className="h-8 text-sm" placeholder="Enter expected value…"
                    value={condition.value} onChange={e => onChange({ ...condition, value: e.target.value })} />
                );
              })()}
            </div>
          )}

          {/* Summary pill */}
          <div className="pt-1 flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-muted-foreground">Preview:</span>
            <span className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full font-medium">
              <GitBranch size={11} />
              {otherFields.find(f => f.fieldKey === condition.fieldKey)?.fieldLabel ?? condition.fieldKey}
              {' '}{op.label}{op.needsValue && condition.value ? ` "${condition.value}"` : ''}
            </span>
          </div>
        </div>
      )}

      {otherFields.length === 0 && (
        <p className="px-4 py-2 text-xs text-muted-foreground border-t border-border">
          Add at least one other field first to enable conditional display.
        </p>
      )}
    </div>
  );
}

export default function FormBuilderPanel() {
  const [forms, setForms] = useState<AppForm[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [loadingForms, setLoadingForms] = useState(true);
  const [loadingFields, setLoadingFields] = useState(false);
  const [editingField, setEditingField] = useState<Partial<FormField> | null>(null);
  const [editingForm, setEditingForm] = useState<Partial<AppForm> | null>(null);
  const [savingField, setSavingField] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [copied, setCopied] = useState(false);

  const selectedForm = forms.find(f => f.id === selectedFormId);
  const selectedVisibility = ((selectedForm as any)?.visibility ?? 'Public') as Visibility;

  // Fields other than the one currently being edited (for condition picker)
  const otherFields = fields.filter(f => f.id !== editingField?.id && !!f.fieldKey);
  const editingCondition = parseCondition((editingField as any)?.condition);

  const loadForms = async () => {
    setLoadingForms(true);
    try {
      const [res, evtRes] = await Promise.all([adminGetForms({}), adminGetEvents({})]);
      setForms(res.forms);
      setEvents(evtRes.events);
      if (res.forms.length > 0 && !selectedFormId) setSelectedFormId(res.forms[0].id);
    } catch { toast.error('Failed to load forms'); }
    finally { setLoadingForms(false); }
  };

  const loadFields = async (formId: string) => {
    setLoadingFields(true);
    try {
      const res = await adminGetFormFields({ formId });
      setFields(res.fields);
    } catch { toast.error('Failed to load fields'); }
    finally { setLoadingFields(false); }
  };

  useEffect(() => { loadForms(); }, []);
  useEffect(() => { if (selectedFormId) loadFields(selectedFormId); }, [selectedFormId]);

  const handleQuickVisibility = async (visibility: Visibility) => {
    if (!selectedForm) return;
    try {
      await adminSaveForm({ id: selectedForm.id, formName: selectedForm.formName!, description: selectedForm.description, formType: (selectedForm.formType ?? 'Custom') as any, active: selectedForm.active ?? true, submitLabel: (selectedForm as any).submitLabel ?? '', visibility });
      toast.success(`Visibility set to "${visibility}"`);
      await loadForms();
    } catch { toast.error('Failed to update visibility'); }
  };

  const handleSaveForm = async () => {
    if (!editingForm?.formName?.trim()) { toast.error('Form name is required'); return; }
    setSavingForm(true);
    try {
      await adminSaveForm({ id: editingForm.id, formName: editingForm.formName!, description: editingForm.description, formType: (editingForm.formType ?? 'Custom') as any, active: editingForm.active ?? true, submitLabel: (editingForm as any).submitLabel ?? '', visibility: ((editingForm as any).visibility ?? 'Public') as Visibility, linkedEventId: (editingForm as any).linkedEventId ?? undefined, maxSubmissions: editingForm.maxSubmissions ?? null, feeAmount: editingForm.feeAmount ?? null, paymentQrUrl: editingForm.paymentQrUrl ?? '', paymentUpiId: editingForm.paymentUpiId ?? '' });
      toast.success(editingForm.id ? 'Form updated!' : 'Form created!');
      setEditingForm(null);
      await loadForms();
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSavingForm(false); }
  };

  const handleDeleteForm = async (id: string) => {
    try { await adminDeleteForm({ id }); toast.success('Form deleted'); setSelectedFormId(null); await loadForms(); }
    catch (e: unknown) { toast.error(e instanceof Error ? e.message : 'Delete failed'); }
  };

  const toggleActive = async (field: FormField) => {
    try {
      await adminSaveFormField({ ...field, formId: field.formId ?? selectedFormId!, fieldLabel: field.fieldLabel ?? '', fieldKey: field.fieldKey ?? '', fieldType: field.fieldType ?? 'Short Text', active: !field.active, condition: (field as any).condition ?? '' });
      setFields(prev => prev.map(f => f.id === field.id ? { ...f, active: !f.active } : f));
    } catch { toast.error('Failed to update field'); }
  };

  const moveField = async (index: number, dir: -1 | 1) => {
    const newFields = [...fields];
    const target = index + dir;
    if (target < 0 || target >= newFields.length) return;
    [newFields[index], newFields[target]] = [newFields[target], newFields[index]];
    const updated = newFields.map((f, i) => ({ ...f, sortOrder: i + 1 }));
    setFields(updated);
    await Promise.all(updated.map(f => adminSaveFormField({ ...f, formId: f.formId ?? selectedFormId!, fieldLabel: f.fieldLabel ?? '', fieldKey: f.fieldKey ?? '', fieldType: f.fieldType ?? 'Short Text', condition: (f as any).condition ?? '' })));
  };

  const handleSaveField = async () => {
    if (!editingField || !selectedFormId) return;
    if (!editingField.fieldLabel?.trim()) { toast.error('Field label is required'); return; }
    if (!editingField.fieldKey?.trim()) { toast.error('Field key is required'); return; }
    setSavingField(true);
    try {
      await adminSaveFormField({
        id: editingField.id,
        formId: editingField.formId ?? selectedFormId,
        fieldLabel: editingField.fieldLabel!,
        fieldKey: editingField.fieldKey!,
        fieldType: editingField.fieldType ?? 'Short Text',
        placeholder: editingField.placeholder,
        options: editingField.options,
        required: editingField.required,
        active: editingField.active ?? true,
        isCore: editingField.isCore ?? false,
        sortOrder: editingField.sortOrder ?? fields.length + 1,
        condition: (editingField as any).condition ?? '',
        showForSports: (editingField as any).showForSports ?? '',
        showForMode: (editingField as any).showForMode ?? 'Both',
      });
      toast.success(editingField.id ? 'Field updated!' : 'Field added!');
      setEditingField(null);
      loadFields(selectedFormId);
    } catch (e: unknown) { toast.error(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSavingField(false); }
  };

  const handleDeleteField = async (id: string) => {
    try { await adminDeleteFormField({ id }); setFields(prev => prev.filter(f => f.id !== id)); toast.success('Field deleted'); }
    catch (e: unknown) { toast.error(e instanceof Error ? e.message : 'Delete failed'); }
  };

  const autoKey = (label: string) =>
    label.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ +(.)/g, (_, c: string) => c.toUpperCase()).replace(/ /g, '');

  const needsOptions = (type?: string) =>
    type === 'Dropdown Select' || type === 'Multi Select' || type === 'Radio Select';

  const visConfig = VISIBILITY_CONFIG[selectedVisibility];

  const handleCopyLink = () => {
    if (!selectedFormId) return;
    const url = `${window.location.origin}/forms/${selectedFormId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      toast.success('Form link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => toast.error('Failed to copy link'));
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 min-h-[520px]">
      {/* Left: Forms List */}
      <div className="w-full md:w-64 md:shrink-0 flex flex-col gap-2">
        <div className="flex items-center justify-between mb-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Forms</p>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setEditingForm({ formType: 'Custom', active: true })}>
            <Plus size={13} className="mr-1" />New
          </Button>
        </div>
        {loadingForms ? (
          <div className="space-y-2">{Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
        ) : (
          <div className="space-y-1.5">
            {forms.map(form => {
              const vis = ((form as any).visibility ?? 'Public') as Visibility;
              const vc = VISIBILITY_CONFIG[vis];
              return (
                <button key={form.id} onClick={() => setSelectedFormId(form.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all text-sm ${form.id === selectedFormId ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-card border-border hover:bg-muted/50'}`}>
                  <div className="flex items-center gap-1.5 font-medium truncate">
                    <span className={form.id === selectedFormId ? 'opacity-80' : 'text-muted-foreground'}>{formTypeIcon[form.formType ?? ''] ?? <ClipboardList size={14} />}</span>
                    <span className="truncate flex-1">{form.formName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={`inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full border font-medium ${form.id === selectedFormId ? 'bg-white/20 text-primary-foreground border-white/30' : vc.badgeClass}`}>
                      {vc.icon}{vc.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Field Editor */}
      <div className="flex-1 min-w-0">
        {!selectedFormId ? (
          <div className="flex flex-col items-center justify-center h-64 text-center text-muted-foreground gap-2">
            <ClipboardList size={32} className="opacity-30" />
            <p>Select a form to manage its fields</p>
          </div>
        ) : (
          <>
            {/* Form header */}
            <div className="flex flex-col gap-3 mb-4">
              <div>
                <h3 className="font-semibold text-lg flex items-center gap-2 flex-wrap">
                  {selectedForm?.formName}
                  <Badge variant="secondary" className="text-xs">{selectedForm?.formType}</Badge>
                </h3>
                {selectedForm?.description && <p className="text-sm text-muted-foreground">{selectedForm.description}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedVisibility !== 'Draft' && (
                  <Button size="sm" variant="outline" onClick={handleCopyLink}>
                    {copied ? <Check size={13} className="mr-1 text-green-600" /> : <Link2 size={13} className="mr-1" />}
                    {copied ? 'Copied!' : 'Copy Link'}
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setEditingForm({ ...selectedForm })}>
                  <Pencil size={13} className="mr-1" />Edit
                </Button>
                {selectedForm?.formType !== 'Member Registration' && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" className="text-destructive border-destructive"><Trash2 size={13} /></Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete "{selectedForm?.formName}"?</AlertDialogTitle>
                        <AlertDialogDescription>This will permanently delete the form and all its fields.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => handleDeleteForm(selectedFormId)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
                <Button size="sm" onClick={() => setEditingField({ ...BLANK_FIELD, formId: selectedFormId })}>
                  <Plus size={13} className="mr-1" />Add Field
                </Button>
              </div>
            </div>

            {/* Visibility Control Panel */}
            <div className="mb-4 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <p className="text-sm font-semibold">Form Visibility</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{visConfig.description}</p>
                </div>
                <span className={`inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border font-medium ${visConfig.badgeClass}`}>
                  {visConfig.icon}{visConfig.label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.entries(VISIBILITY_CONFIG) as [Visibility, typeof VISIBILITY_CONFIG[Visibility]][]).map(([key, cfg]) => (
                  <button key={key} onClick={() => handleQuickVisibility(key)}
                    className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-xs font-medium transition-all ${selectedVisibility === key ? 'border-primary bg-primary/5 text-primary shadow-sm' : 'border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'}`}>
                    <span className="text-base">{key === 'Public' ? '🌐' : key === 'Members Only' ? '🔐' : '📝'}</span>
                    <span>{cfg.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {selectedForm && <FormPaymentPanel form={selectedForm} onSaved={loadForms} />}

            <div className="mb-3 p-2.5 rounded-lg bg-primary/5 border border-primary/20 text-xs text-primary flex items-center gap-2">
              <Eye size={13} />Active fields appear on the public form in this order.
            </div>

            {loadingFields ? (
              <div className="space-y-2">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
            ) : fields.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <p>No fields yet. Click "+ Add Field" to get started.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {fields.map((field, index) => {
                  const hasCondition = !!parseCondition((field as any).condition);
                  return (
                    <div key={field.id}
                      className={`flex flex-wrap items-center gap-3 border rounded-xl px-4 py-3 transition-all ${field.active ? 'bg-card border-border' : 'bg-muted/30 border-dashed opacity-60'}`}>
                      <div className="flex flex-col gap-0.5 text-muted-foreground/40">
                        <ChevronUp size={14} className="cursor-pointer hover:text-foreground" onClick={() => moveField(index, -1)} />
                        <ChevronDown size={14} className="cursor-pointer hover:text-foreground" onClick={() => moveField(index, 1)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{field.fieldLabel ?? '—'}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeColor[field.fieldType ?? ''] ?? 'bg-muted text-muted-foreground'}`}>{field.fieldType}</span>
                          {field.required && <Badge variant="outline" className="text-xs">Required</Badge>}
                          {field.isCore && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Lock size={11} />Core</span>}
                          {hasCondition && (
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                              <GitBranch size={11} />Conditional
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          key: <code className="bg-muted px-1 rounded">{field.fieldKey}</code>
                          {field.placeholder && <span className="ml-2">· {field.placeholder}</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {field.active ? <Eye size={13} className="text-primary" /> : <EyeOff size={13} className="text-muted-foreground" />}
                        <Switch checked={!!field.active} onCheckedChange={() => toggleActive(field)} />
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingField({ ...field })}>
                          <Pencil size={14} />
                        </Button>
                        {!field.isCore && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive"><Trash2 size={14} /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete "{field.fieldLabel}"?</AlertDialogTitle>
                                <AlertDialogDescription>This field will be permanently removed from this form.</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => handleDeleteField(field.id)}>Delete</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Edit Form Dialog */}
      <Dialog open={!!editingForm} onOpenChange={open => !open && setEditingForm(null)}>
        <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingForm?.id ? 'Edit Form' : 'Create New Form'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>Form Name <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. Durga Puja 2025 Sign-up" value={editingForm?.formName ?? ''} onChange={e => setEditingForm(f => ({ ...f, formName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Form Type</Label>
              <Select value={editingForm?.formType ?? 'Custom'} onValueChange={v => setEditingForm(f => ({ ...f, formType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Event Registration">Event Registration</SelectItem>
                  <SelectItem value="Custom">Custom</SelectItem>
                  <SelectItem value="Tournament Registration">Tournament Registration (Sports)</SelectItem>
                  <SelectItem value="Team Owner Registration">Team Owner Registration (Sports)</SelectItem>
                  {editingForm?.formType === 'Member Registration' && <SelectItem value="Member Registration">Member Registration</SelectItem>}
                </SelectContent>
              </Select>
            </div>
            {(editingForm?.formType === 'Event Registration') && (
              <div className="space-y-1.5">
                <Label>Linked Event</Label>
                <Select value={(editingForm as any)?.linkedEventId ?? '_none'} onValueChange={v => setEditingForm(f => ({ ...f, linkedEventId: v === '_none' ? undefined : v } as any))}>
                  <SelectTrigger><SelectValue placeholder="Select an event" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">— No event linked —</SelectItem>
                    {events.map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.eventTitle ?? 'Untitled'}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Submissions to this form will be treated as registrations for the linked event.</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Visibility</Label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.entries(VISIBILITY_CONFIG) as [Visibility, typeof VISIBILITY_CONFIG[Visibility]][]).map(([key, cfg]) => {
                  const currentVis = ((editingForm as any)?.visibility ?? 'Public') as Visibility;
                  return (
                    <button key={key} type="button" onClick={() => setEditingForm(f => ({ ...f, visibility: key } as any))}
                      className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border text-xs font-medium transition-all ${currentVis === key ? 'border-primary bg-primary/5 text-primary' : 'border-border text-muted-foreground hover:border-primary/50'}`}>
                      <span>{key === 'Public' ? '🌐' : key === 'Members Only' ? '🔐' : '📝'}</span>
                      <span>{cfg.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">{VISIBILITY_CONFIG[((editingForm as any)?.visibility ?? 'Public') as Visibility].description}</p>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea rows={2} placeholder="What is this form for?" value={editingForm?.description ?? ''} onChange={e => setEditingForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <FormPaymentSettings value={editingForm ?? {}} onChange={v => setEditingForm(f => ({ ...f, ...v }))} />
            <div className="space-y-1.5">
              <Label>Submit Button Label</Label>
              <Input placeholder="e.g. Submit Registration, Join Now" value={(editingForm as any)?.submitLabel ?? ''} onChange={e => setEditingForm(f => ({ ...f, submitLabel: e.target.value } as any))} />
              <p className="text-xs text-muted-foreground">Leave blank to use the default label.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingForm(null)}>Cancel</Button>
            <Button onClick={handleSaveForm} disabled={savingForm}>{savingForm ? 'Saving...' : editingForm?.id ? 'Save Changes' : 'Create Form'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Field Dialog */}
      <Dialog open={!!editingField} onOpenChange={open => !open && setEditingField(null)}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingField?.id ? 'Edit Field' : 'Add New Field'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label>Field Label <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. T-Shirt Size" value={editingField?.fieldLabel ?? ''}
                onChange={e => { const label = e.target.value; setEditingField(f => ({ ...f, fieldLabel: label, fieldKey: f?.id ? f.fieldKey : autoKey(label) })); }} />
            </div>
            <div className="space-y-1.5">
              <Label>Field Key <span className="text-destructive">*</span></Label>
              <Input placeholder="e.g. tShirtSize" value={editingField?.fieldKey ?? ''} disabled={!!editingField?.isCore}
                onChange={e => setEditingField(f => ({ ...f, fieldKey: e.target.value }))} />
              <p className="text-xs text-muted-foreground">Auto-generated from label. Unique identifier per form.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Field Type</Label>
              <Select value={editingField?.fieldType ?? 'Short Text'} onValueChange={v => setEditingField(f => ({ ...f, fieldType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {editingField?.fieldType === 'Member Multi Select' && (
              <div className="p-3 rounded-lg bg-pink-50 border border-pink-200 text-xs text-pink-700">
                👥 This field auto-populates with the list of approved community members.
              </div>
            )}
            {editingField?.fieldType === 'Upload Audio/Video' && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
                🎵 Members can upload audio (MP3, WAV, OGG) or video (MP4, WebM, MOV) files up to 25 MB. The file URL is saved with the submission.
              </div>
            )}
            {editingField?.fieldType !== 'Member Multi Select' && (
              <div className="space-y-1.5">
                <Label>Placeholder</Label>
                <Input placeholder="Hint text inside the input..." value={editingField?.placeholder ?? ''} onChange={e => setEditingField(f => ({ ...f, placeholder: e.target.value }))} />
              </div>
            )}
            {needsOptions(editingField?.fieldType) && (
              <div className="space-y-1.5">
                <Label>Options <span className="text-destructive">*</span></Label>
                <Textarea placeholder="Option A, Option B, Option C" rows={2} value={editingField?.options ?? ''} onChange={e => setEditingField(f => ({ ...f, options: e.target.value }))} />
                <p className="text-xs text-muted-foreground">Comma-separated choices.</p>
              </div>
            )}
            <div className="flex items-center justify-between border rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-medium">Required field</p>
                <p className="text-xs text-muted-foreground">Must be filled to submit</p>
              </div>
              <Switch checked={!!editingField?.required} onCheckedChange={v => setEditingField(f => ({ ...f, required: v }))} />
            </div>

            {selectedForm?.formType === 'Tournament Registration' && (
              <SportAudienceEditor
                sports={(editingField as any)?.showForSports ?? ''}
                mode={(editingField as any)?.showForMode ?? 'Both'}
                onChange={v => setEditingField(f => ({ ...f, ...v } as any))}
              />
            )}

            {/* Condition editor */}
            <ConditionEditor
              condition={editingCondition}
              otherFields={otherFields}
              onChange={c => setEditingField(f => ({ ...f, condition: serializeCondition(c) } as any))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingField(null)}>Cancel</Button>
            <Button onClick={handleSaveField} disabled={savingField}>{savingField ? 'Saving...' : editingField?.id ? 'Save Changes' : 'Add Field'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
