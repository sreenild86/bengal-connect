import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getFormById, submitForm, getApprovedMemberNames } from 'zite-endpoints-sdk';
import type { GetFormByIdOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Lock, FileX, ClipboardList } from 'lucide-react';
import { toast } from 'sonner';

type FormData = NonNullable<GetFormByIdOutputType['form']>;
type FormField = GetFormByIdOutputType['fields'][0];

function FieldInput({
  field,
  value,
  onChange,
  memberNames,
}: {
  field: FormField;
  value: string;
  onChange: (v: string) => void;
  memberNames: string[];
}) {
  const commonClass = 'w-full';

  if (field.fieldType === 'Long Text') {
    return (
      <Textarea
        className={commonClass}
        placeholder={field.placeholder ?? ''}
        value={value}
        onChange={e => onChange(e.target.value)}
        rows={4}
        required={field.required}
      />
    );
  }

  if (field.fieldType === 'Dropdown Select') {
    const options = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
    return (
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className={commonClass}>
          <SelectValue placeholder={field.placeholder || 'Select an option'} />
        </SelectTrigger>
        <SelectContent>
          {options.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  }

  if (field.fieldType === 'Radio Select') {
    const options = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
    return (
      <div className="flex flex-col gap-2">
        {options.map(opt => (
          <label key={opt} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={field.fieldKey}
              value={opt}
              checked={value === opt}
              onChange={() => onChange(opt)}
              className="accent-primary"
            />
            <span className="text-sm">{opt}</span>
          </label>
        ))}
      </div>
    );
  }

  if (field.fieldType === 'Multi Select') {
    const options = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
    const selected = value ? value.split(',').map(v => v.trim()) : [];
    const toggle = (opt: string) => {
      const next = selected.includes(opt) ? selected.filter(s => s !== opt) : [...selected, opt];
      onChange(next.join(', '));
    };
    return (
      <div className="flex flex-col gap-2">
        {options.map(opt => (
          <label key={opt} className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={selected.includes(opt)} onCheckedChange={() => toggle(opt)} />
            <span className="text-sm">{opt}</span>
          </label>
        ))}
      </div>
    );
  }

  if (field.fieldType === 'Member Multi Select') {
    const selected = value ? value.split(',').map(v => v.trim()) : [];
    const toggle = (name: string) => {
      const next = selected.includes(name) ? selected.filter(s => s !== name) : [...selected, name];
      onChange(next.join(', '));
    };
    return (
      <div className="max-h-48 overflow-y-auto border rounded-lg p-2 space-y-1">
        {memberNames.length === 0 && <p className="text-xs text-muted-foreground p-2">Loading members…</p>}
        {memberNames.map(name => (
          <label key={name} className="flex items-center gap-2 cursor-pointer p-1 rounded hover:bg-muted">
            <Checkbox checked={selected.includes(name)} onCheckedChange={() => toggle(name)} />
            <span className="text-sm">{name}</span>
          </label>
        ))}
      </div>
    );
  }

  const inputType: Record<string, string> = {
    Email: 'email', Phone: 'tel', Date: 'date', Number: 'number',
  };

  return (
    <Input
      className={commonClass}
      type={inputType[field.fieldType] ?? 'text'}
      placeholder={field.placeholder ?? ''}
      value={value}
      onChange={e => onChange(e.target.value)}
      required={field.required}
    />
  );
}

export default function FormPage() {
  const { formId } = useParams<{ formId: string }>();
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormData | null>(null);
  const [fields, setFields] = useState<FormField[]>([]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [memberNames, setMemberNames] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!formId) return;
    getFormById({ formId })
      .then(res => {
        setForm(res.form);
        setFields(res.fields);
      })
      .catch(() => toast.error('Failed to load form'))
      .finally(() => setLoading(false));
  }, [formId]);

  // Load member names if needed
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

    // Validate required fields
    for (const field of fields) {
      if (field.required && !values[field.fieldKey]?.trim()) {
        toast.error(`"${field.fieldLabel}" is required`);
        return;
      }
    }

    setSubmitting(true);
    try {
      await submitForm({
        formId,
        responses: values,
        submitterEmail: user?.email,
      });
      setSubmitted(true);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Loading state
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

  // Form not found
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

  // Draft — not available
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

  // Members Only — require login
  if (form.visibility === 'Members Only' && !user) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-4 max-w-sm">
          <Lock size={48} className="mx-auto text-muted-foreground/40" />
          <h2 className="text-xl font-semibold">Members Only</h2>
          <p className="text-muted-foreground">You need to sign in to access this form.</p>
          <Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>
            Sign In to Continue
          </Button>
        </div>
      </div>
    );
  }

  // Success state
  if (submitted) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="text-center space-y-4 max-w-sm">
          <CheckCircle2 size={56} className="mx-auto text-green-500" />
          <h2 className="text-2xl font-bold">Thank You!</h2>
          <p className="text-muted-foreground">Your response to <strong>{form.formName}</strong> has been submitted successfully.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80vh] py-10 px-4">
      <div className="max-w-lg mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <h1 className="text-2xl font-bold">{form.formName}</h1>
            {form.visibility === 'Members Only' && (
              <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                <Lock size={11} />Members Only
              </Badge>
            )}
          </div>
          {form.description && (
            <p className="text-muted-foreground">{form.description}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {fields.map(field => (
            <div key={field.id} className="space-y-1.5">
              <Label className="text-sm font-medium">
                {field.fieldLabel}
                {field.required && <span className="text-destructive ml-1">*</span>}
              </Label>
              <FieldInput
                field={field}
                value={values[field.fieldKey] ?? ''}
                onChange={v => setValues(prev => ({ ...prev, [field.fieldKey]: v }))}
                memberNames={memberNames}
              />
            </div>
          ))}

          {fields.length === 0 && (
            <p className="text-muted-foreground text-center py-8">This form has no fields configured yet.</p>
          )}

          {fields.length > 0 && (
            <Button type="submit" className="w-full mt-4" disabled={submitting}>
              {submitting ? 'Submitting…' : (form.submitLabel || 'Submit')}
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}
