import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getFormById, submitForm, updateMySubmission, getApprovedMemberNames } from 'zitejs/api';
import type { GetFormByIdOutputType } from 'zitejs/api';
import { uploadFile } from 'zitejs/upload';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Label } from '@project/components/ui/label';
import { Checkbox } from '@project/components/ui/checkbox';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { CheckCircle2, Lock, FileX, ClipboardList, Search, ChevronDown, X, GitBranch, Upload, ImageIcon, Loader2 } from 'lucide-react';

/* ── Condition evaluation ── */
interface FieldCondition {
  fieldKey: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'is_filled' | 'is_empty';
  value: string;
}

function evaluateCondition(condition: FieldCondition, values: Record<string, string>): boolean {
  const fieldValue = (values[condition.fieldKey] ?? '').trim();
  switch (condition.operator) {
    case 'equals':     return fieldValue === condition.value;
    case 'not_equals': return fieldValue !== condition.value;
    case 'contains':   return fieldValue.toLowerCase().includes(condition.value.toLowerCase());
    case 'is_filled':  return fieldValue !== '';
    case 'is_empty':   return fieldValue === '';
    default:           return true;
  }
}

function isFieldVisible(field: FormField, values: Record<string, string>): boolean {
  if (!field.condition) return true;
  try {
    const cond = JSON.parse(field.condition) as FieldCondition;
    return evaluateCondition(cond, values);
  } catch { return true; }
}
import { toast } from 'sonner';

type FormData = NonNullable<GetFormByIdOutputType['form']>;
type FormField = GetFormByIdOutputType['fields'][0];

/* ── Searchable single-select dropdown ── */
function DropdownSelectField({ field, value, onChange }: { field: FormField; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const options = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-3 py-2 border border-border rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      >
        <span className={value ? 'text-foreground' : 'text-muted-foreground'}>
          {value || (field.placeholder || 'Select an option')}
        </span>
        <div className="flex items-center gap-1">
          {value && (
            <X size={13} className="text-muted-foreground hover:text-foreground"
              onClick={e => { e.stopPropagation(); onChange(''); setSearch(''); }} />
          )}
          <ChevronDown size={14} className="text-muted-foreground" />
        </div>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-popover border border-border rounded-md shadow-md overflow-hidden">
          <div className="p-2 border-b border-border">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                className="pl-7 h-8 text-sm"
                placeholder="Search options…"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0
              ? <p className="text-xs text-muted-foreground text-center py-3">No results</p>
              : filtered.map(opt => (
                <button
                  key={opt} type="button"
                  onClick={() => { onChange(opt); setOpen(false); setSearch(''); }}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors ${value === opt ? 'bg-primary/10 text-primary font-medium' : ''}`}
                >
                  {opt}
                </button>
              ))
            }
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Searchable multi-select (checkbox list) ── */
function MultiSelectField({ field, value, onChange }: { field: FormField; value: string; onChange: (v: string) => void }) {
  const [search, setSearch] = useState('');
  const options = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  const filtered = options.filter(o => o.toLowerCase().includes(search.toLowerCase()));
  const selected = value ? value.split(',').map(v => v.trim()).filter(Boolean) : [];
  const toggle = (opt: string) => {
    const next = selected.includes(opt) ? selected.filter(s => s !== opt) : [...selected, opt];
    onChange(next.join(', '));
  };
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <div className="p-2 border-b border-border bg-muted/30">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-7 h-8 text-sm bg-background" placeholder="Search options…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="max-h-48 overflow-y-auto p-2 space-y-1">
        {filtered.length === 0
          ? <p className="text-xs text-muted-foreground text-center py-2">No results</p>
          : filtered.map(opt => (
            <label key={opt} className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-muted">
              <Checkbox checked={selected.includes(opt)} onCheckedChange={() => toggle(opt)} />
              <span className="text-sm">{opt}</span>
            </label>
          ))
        }
      </div>
      {selected.length > 0 && (
        <div className="px-3 py-2 border-t border-border bg-muted/20 flex flex-wrap gap-1">
          {selected.map(s => (
            <span key={s} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
              {s}
              <X size={11} className="cursor-pointer" onClick={() => toggle(s)} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Searchable member multi-select ── */
function MemberMultiSelectField({ value, onChange, memberNames }: { value: string; onChange: (v: string) => void; memberNames: string[] }) {
  const [search, setSearch] = useState('');
  const filtered = memberNames.filter(n => n.toLowerCase().includes(search.toLowerCase()));
  const selected = value ? value.split(',').map(v => v.trim()).filter(Boolean) : [];
  const toggle = (name: string) => {
    const next = selected.includes(name) ? selected.filter(s => s !== name) : [...selected, name];
    onChange(next.join(', '));
  };
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <div className="p-2 border-b border-border bg-muted/30">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-7 h-8 text-sm bg-background" placeholder="Search members…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>
      <div className="max-h-48 overflow-y-auto p-2 space-y-1">
        {memberNames.length === 0
          ? <p className="text-xs text-muted-foreground text-center py-2">Loading members…</p>
          : filtered.length === 0
            ? <p className="text-xs text-muted-foreground text-center py-2">No members found</p>
            : filtered.map(name => (
              <label key={name} className="flex items-center gap-2 cursor-pointer p-1.5 rounded hover:bg-muted">
                <Checkbox checked={selected.includes(name)} onCheckedChange={() => toggle(name)} />
                <span className="text-sm">{name}</span>
              </label>
            ))
        }
      </div>
      {selected.length > 0 && (
        <div className="px-3 py-2 border-t border-border bg-muted/20 flex flex-wrap gap-1">
          {selected.map(s => (
            <span key={s} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
              {s}
              <X size={11} className="cursor-pointer" onClick={() => toggle(s)} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Upload Screenshot field (multi-image) ── */
function parseImageUrls(value: string): string[] {
  if (!value) return [];
  try { const arr = JSON.parse(value); return Array.isArray(arr) ? arr : [value]; }
  catch { return [value]; }
}

function UploadScreenshotField({ field, value, onChange }: {
  field: FormField; value: string; onChange: (v: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const urls = parseImageUrls(value);

  const addUrls = (newUrls: string[]) => {
    const merged = [...urls, ...newUrls];
    onChange(JSON.stringify(merged));
  };

  const removeUrl = (idx: number) => {
    const next = urls.filter((_, i) => i !== idx);
    onChange(next.length ? JSON.stringify(next) : '');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFiles = async (files: File[]) => {
    const images = files.filter(f => f.type.startsWith('image/'));
    if (!images.length) return;
    setUploading(true);
    setUploadingCount(images.length);
    try {
      const results = await Promise.all(
        images.map(f => uploadFile({ data: f, filename: f.name }))
      );
      addUrls(results.map(r => r.fileUrl));
    } catch {
      toast.error('Some images failed to upload. Please try again.');
    } finally {
      setUploading(false);
      setUploadingCount(0);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) handleFiles(files);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) handleFiles(files);
  };

  return (
    <div className="space-y-3">
      {/* Uploaded images grid */}
      {urls.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {urls.map((url, idx) => (
            <div key={idx} className="relative group rounded-lg overflow-hidden border border-border aspect-square bg-muted/30">
              <img
                src={url}
                alt={`Screenshot ${idx + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeUrl(idx)}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-background/80 backdrop-blur-sm border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive hover:text-destructive-foreground hover:border-destructive"
              >
                <X size={12} />
              </button>
              <div className="absolute bottom-0 left-0 right-0 bg-background/60 backdrop-blur-sm text-xs text-center py-0.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                #{idx + 1}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Drop zone */}
      <div
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-5 cursor-pointer transition-colors
          ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'}
          ${uploading ? 'pointer-events-none opacity-60' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleInputChange}
          required={field.required && urls.length === 0}
        />
        {uploading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 size={24} className="text-primary animate-spin" />
            <p className="text-sm text-muted-foreground">
              Uploading {uploadingCount} image{uploadingCount !== 1 ? 's' : ''}…
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
              <Upload size={18} className="text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-foreground">
                {urls.length > 0 ? 'Add more images' : (field.placeholder || 'Click to upload or drag & drop')}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                PNG, JPG, GIF, WebP · Multiple allowed · Max 25 MB each
              </p>
            </div>
          </div>
        )}
      </div>

      {urls.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {urls.length} image{urls.length !== 1 ? 's' : ''} selected · Hover over an image to remove it
        </p>
      )}
    </div>
  );
}

/* ── Upload Audio/Video field ── */
function UploadAudioVideoField({ field, value, onChange }: {
  field: FormField; value: string; onChange: (v: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const ACCEPTED = 'audio/mpeg,audio/wav,audio/ogg,audio/aac,audio/flac,audio/mp4,audio/x-m4a,video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska';

  const isAudio = (url: string) => /\.(mp3|wav|ogg|aac|flac|m4a)(\?|$)/i.test(url) || url.includes('audio');
  const isVideo = (url: string) => !isAudio(url);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      onChange(fileUrl);
      toast.success('File uploaded successfully!');
    } catch {
      toast.error('Upload failed. Please try again.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) handleFiles(files);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) handleFiles(files);
  };

  const fileName = value ? decodeURIComponent(value.split('/').pop()?.split('?')[0] ?? 'Uploaded file') : '';

  return (
    <div className="space-y-3">
      {/* Uploaded file preview */}
      {value && (
        <div className="border border-border rounded-xl overflow-hidden bg-card">
          {isAudio(value) ? (
            <div className="p-3 space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-base">🎵</span>
                </div>
                <span className="truncate flex-1 text-xs">{fileName}</span>
                <button type="button" onClick={() => onChange('')}
                  className="w-6 h-6 rounded-full bg-muted hover:bg-destructive/10 hover:text-destructive flex items-center justify-center flex-shrink-0 transition-colors">
                  <X size={12} />
                </button>
              </div>
              <audio controls src={value} className="w-full h-10" />
            </div>
          ) : (
            <div className="space-y-2 p-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-base">🎬</span>
                </div>
                <span className="truncate flex-1 text-xs">{fileName}</span>
                <button type="button" onClick={() => onChange('')}
                  className="w-6 h-6 rounded-full bg-muted hover:bg-destructive/10 hover:text-destructive flex items-center justify-center flex-shrink-0 transition-colors">
                  <X size={12} />
                </button>
              </div>
              <video controls src={value} className="w-full rounded-lg max-h-48 bg-black" />
            </div>
          )}
        </div>
      )}

      {/* Drop zone (hidden after upload, shown for replace) */}
      {!value && (
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-6 cursor-pointer transition-colors
            ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'}
            ${uploading ? 'pointer-events-none opacity-60' : ''}`}
        >
          <input ref={inputRef} type="file" accept={ACCEPTED} className="hidden"
            onChange={handleInputChange} required={field.required && !value} />
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 size={26} className="text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Uploading…</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-xl">🎵</div>
              <div>
                <p className="text-sm font-medium text-foreground">{field.placeholder || 'Click to upload or drag & drop'}</p>
                <p className="text-xs text-muted-foreground mt-0.5">MP3, WAV, OGG, AAC · MP4, WebM, MOV · Max 25 MB</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Replace button when file already selected */}
      {value && (
        <button type="button" onClick={() => inputRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground border border-dashed border-border rounded-lg hover:border-primary/50 hover:text-primary transition-colors">
          <Upload size={13} />Replace file
          <input ref={inputRef} type="file" accept={ACCEPTED} className="hidden" onChange={handleInputChange} />
        </button>
      )}
    </div>
  );
}

/* ── Generic field renderer ── */
function FieldInput({ field, value, onChange, memberNames }: {
  field: FormField; value: string; onChange: (v: string) => void; memberNames: string[];
}) {
  if (field.fieldType === 'Long Text') {
    return <Textarea placeholder={field.placeholder ?? ''} value={value} onChange={e => onChange(e.target.value)} rows={4} required={field.required} />;
  }
  if (field.fieldType === 'Dropdown Select') {
    return <DropdownSelectField field={field} value={value} onChange={onChange} />;
  }
  if (field.fieldType === 'Multi Select') {
    return <MultiSelectField field={field} value={value} onChange={onChange} />;
  }
  if (field.fieldType === 'Radio Select') {
    const options = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
    return (
      <div className="flex flex-col gap-2">
        {options.map(opt => (
          <label key={opt} className="flex items-center gap-2 cursor-pointer">
            <input type="radio" name={field.fieldKey} value={opt} checked={value === opt} onChange={() => onChange(opt)} className="accent-primary" />
            <span className="text-sm">{opt}</span>
          </label>
        ))}
      </div>
    );
  }
  if (field.fieldType === 'Member Multi Select') {
    return <MemberMultiSelectField value={value} onChange={onChange} memberNames={memberNames} />;
  }
  if (field.fieldType === 'Upload Screenshot') {
    return <UploadScreenshotField field={field} value={value} onChange={onChange} />;
  }
  if (field.fieldType === 'Upload Audio/Video') {
    return <UploadAudioVideoField field={field} value={value} onChange={onChange} />;
  }
  const inputType: Record<string, string> = { Email: 'email', Phone: 'tel', Date: 'date', Number: 'number' };
  return (
    <Input type={inputType[field.fieldType] ?? 'text'} placeholder={field.placeholder ?? ''} value={value}
      onChange={e => onChange(e.target.value)} required={field.required} />
  );
}

/* ── Main page ── */
export default function FormPage({ embedded }: { embedded?: { formId: string; tournamentId?: string; onDone?: () => void } } = {}) {
  const params = useParams<{ formId: string }>();
  const formId = embedded?.formId ?? params.formId;
  const [searchParams] = useSearchParams();
  const submissionId = embedded ? null : searchParams.get('submissionId');
  const isEditMode = !!submissionId;
  const tournamentParam = embedded ? embedded.tournamentId : (searchParams.get('tournament') || undefined);

  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormData | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [memberNames, setMemberNames] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  const fetchForm = useCallback(() => {
    if (!formId) return;
    getFormById({ formId, tournamentId: tournamentParam })
      .then(res => { setForm(res.form); setFields(res.fields); })
      .catch(() => toast.error('Failed to load form'))
      .finally(() => setLoading(false));
  }, [formId, tournamentParam]);

  // Pre-fill existing responses when editing
  useEffect(() => {
    if (!isEditMode) return;
    // submissionId query param is present — responses come from MySubmissionsPage via sessionStorage
    const stored = sessionStorage.getItem(`submission_edit_${submissionId}`);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Record<string, string>;
        setValues(parsed);
      } catch {}
    }
  }, [isEditMode, submissionId]);

  // Fetch on mount / formId change
  useEffect(() => {
    fetchForm();
  }, [fetchForm]);

  // Re-fetch whenever the browser tab regains focus (picks up admin changes)
  useEffect(() => {
    let last = Date.now();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5 * 60_000) return;
      last = Date.now();
      fetchForm();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchForm]);

  useEffect(() => {
    if (fields.some(f => f.fieldType === 'Member Multi Select')) {
      getApprovedMemberNames({})
        .then(res => setMemberNames(res.members.map(m => m.fullName)))
        .catch(() => {});
    }
  }, [fields]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formId) return;
    // Only validate visible fields
    for (const field of fields) {
      if (!isFieldVisible(field, values)) continue;
      if (field.required && !values[field.fieldKey]?.trim()) {
        toast.error(`"${field.fieldLabel}" is required`);
        return;
      }
    }

    const isOwnerForm = form?.formType === 'Team Owner Registration';
    if (isOwnerForm && !user && (!guestName.trim() || !guestPhone.trim())) {
      toast.error('Please enter your name and phone number');
      return;
    }
    setSubmitting(true);
    try {
      const visibleResponses: Record<string, string> = Object.fromEntries(
        fields.filter(f => isFieldVisible(f, values)).map(f => [f.fieldKey, values[f.fieldKey] ?? ''])
      );
      if (isOwnerForm && !user) { visibleResponses.fullName = guestName.trim(); visibleResponses.phone = guestPhone.trim(); }
      if (isEditMode && submissionId) {
        await updateMySubmission({ submissionId, responses: visibleResponses });
        sessionStorage.removeItem(`submission_edit_${submissionId}`);
      } else {
        await submitForm({ formId, responses: visibleResponses, submitterEmail: user?.email, tournamentId: tournamentParam });
      }
      setSubmitted(true);
      embedded?.onDone?.();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="w-full max-w-lg space-y-4 p-6">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <div className="space-y-3 pt-4">
            {Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        </div>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <ClipboardList size={48} className="mx-auto text-muted-foreground/40" />
          <h2 className="text-xl font-semibold">Form Not Found</h2>
          <p className="text-muted-foreground">This form doesn't exist or has been removed.</p>
        </div>
      </div>
    );
  }

  if (form.visibility === 'Draft') {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-3">
          <FileX size={48} className="mx-auto text-muted-foreground/40" />
          <h2 className="text-xl font-semibold">Form Unavailable</h2>
          <p className="text-muted-foreground">This form is not currently accepting submissions.</p>
        </div>
      </div>
    );
  }

  if (form.visibility === 'Members Only' && !user) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-4 max-w-sm">
          <Lock size={48} className="mx-auto text-muted-foreground/40" />
          <h2 className="text-xl font-semibold">Members Only</h2>
          <p className="text-muted-foreground">You need to sign in to access this form.</p>
          <Button onClick={() => loginWithRedirect()}>Sign In to Continue</Button>
        </div>
      </div>
    );
  }

  if (form.isFull && !isEditMode && !submitted) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-3 max-w-sm">
          <ClipboardList size={48} className="mx-auto text-muted-foreground/40" />
          <h2 className="text-xl font-semibold">Registrations Full</h2>
          <p className="text-muted-foreground">All {form.maxSubmissions} spots for <strong>{form.formName}</strong> have been filled.</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-4 max-w-sm">
          <CheckCircle2 size={56} className="mx-auto text-green-500" />
          <h2 className="text-2xl font-bold">{isEditMode ? 'Updated!' : 'Thank You!'}</h2>
          <p className="text-muted-foreground">
            {isEditMode
              ? <>Your response to <strong>{form.formName}</strong> has been updated successfully.</>
              : <>Your response to <strong>{form.formName}</strong> has been submitted successfully.</>}
          </p>
          {isEditMode && (
            <Button variant="outline" onClick={() => window.history.back()}>Back to My Submissions</Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] py-10 px-4">
      <div className="max-w-lg mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <h1 className="text-2xl font-bold">{isEditMode ? `Edit: ${form.formName}` : form.formName}</h1>
            {form.visibility === 'Members Only' && (
              <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                <Lock size={11} />Members Only
              </Badge>
            )}
          </div>
          {isEditMode && (
            <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2">
              ✏️ You are editing a pending submission. Changes will replace your previous response.
            </p>
          )}
          {form.description && <p className="text-md font-bold mb-8 leading-relaxed whitespace-pre-line">{form.description}</p>}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {form.formType === 'Team Owner Registration' && !isEditMode && (user ? (
            <div className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
              <p className="text-xs text-muted-foreground mb-0.5">Registering as</p>
              <p className="font-medium">{user.name || user.email}</p>
              <p className="text-xs text-muted-foreground">Your name and phone number are taken from your member profile.</p>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Full Name <span className="text-destructive">*</span></Label>
                <Input value={guestName} onChange={e => setGuestName(e.target.value)} placeholder="Your full name" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium">Phone Number <span className="text-destructive">*</span></Label>
                <Input type="tel" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} placeholder="10-digit mobile number" />
              </div>
            </>
          ))}

          {(form.feeAmount || form.paymentQrUrl || form.paymentUpiId) && !isEditMode && (
            <div className="rounded-xl border border-border p-4 text-center space-y-2">
              {form.feeAmount ? <p className="text-sm font-semibold text-primary">Registration Fee: ₹{form.feeAmount}/-</p> : null}
              {form.paymentQrUrl && (
                <div className="inline-block p-3 bg-white rounded-xl border border-border">
                  <img src={form.paymentQrUrl} alt="Payment QR code" className="w-[200px] rounded-lg" />
                </div>
              )}
              {form.paymentUpiId && <p className="text-sm">UPI: <span className="font-mono font-medium select-all">{form.paymentUpiId}</span></p>}
              <p className="text-xs text-muted-foreground">Pay using the QR or UPI above, then upload the screenshot below.</p>
              {form.maxSubmissions ? <p className="text-xs text-muted-foreground">Spots filled: {form.submissionCount}/{form.maxSubmissions}</p> : null}
            </div>
          )}

          {fields.map(field => {
            const visible = isFieldVisible(field, values);
            if (!visible) return null;
            const hasCondition = !!field.condition;
            return (
              <div key={field.id} className="space-y-1.5">
                <Label className="text-sm font-medium flex items-center gap-1.5">
                  {field.fieldLabel}
                  {field.required && <span className="text-destructive">*</span>}
                  {hasCondition && (
                    <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground/60 font-normal">
                      <GitBranch size={11} />
                    </span>
                  )}
                </Label>
                <FieldInput
                  field={field}
                  value={values[field.fieldKey] ?? ''}
                  onChange={v => setValues(prev => ({ ...prev, [field.fieldKey]: v }))}
                  memberNames={memberNames}
                />
              </div>
            );
          })}

          {fields.length === 0 && (
            <p className="text-muted-foreground text-center py-8">This form has no fields configured yet.</p>
          )}

          {fields.length > 0 && (
            <Button type="submit" className="w-full mt-4" disabled={submitting}>
              {submitting
                ? (isEditMode ? 'Saving…' : 'Submitting…')
                : isEditMode ? 'Save Changes' : (form.submitLabel || 'Submit')}
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}
