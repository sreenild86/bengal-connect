import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getCustomPage, submitCustomPageForm, GetCustomPageOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { CheckCircle2, Lock } from 'lucide-react';

type PageData = GetCustomPageOutputType;
type Field = PageData['fields'][0];

function FieldRenderer({ field, value, onChange }: { field: Field; value: string; onChange: (v: string) => void }) {
  const base = 'w-full';
  switch (field.fieldType) {
    case 'long_text':
      return <Textarea className={base} placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} rows={4} />;
    case 'number':
      return <Input type="number" className={base} placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} />;
    case 'date':
      return <Input type="date" className={base} value={value} onChange={e => onChange(e.target.value)} />;
    case 'email':
      return <Input type="email" className={base} placeholder={field.placeholder ?? 'email@example.com'} value={value} onChange={e => onChange(e.target.value)} />;
    case 'phone':
      return <Input type="tel" className={base} placeholder={field.placeholder ?? '+91 00000 00000'} value={value} onChange={e => onChange(e.target.value)} />;
    case 'checkbox':
      return (
        <div className="flex items-center gap-2">
          <Checkbox id={field.id} checked={value === 'true'} onCheckedChange={v => onChange(v ? 'true' : 'false')} />
          <label htmlFor={field.id} className="text-sm cursor-pointer">{field.fieldLabel}</label>
        </div>
      );
    case 'dropdown':
      return (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className={base}><SelectValue placeholder={field.placeholder ?? 'Select an option…'} /></SelectTrigger>
          <SelectContent>{field.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
        </Select>
      );
    default:
      return <Input className={base} placeholder={field.placeholder} value={value} onChange={e => onChange(e.target.value)} />;
  }
}

export default function CustomPageView() {
  const { slug } = useParams<{ slug: string }>();
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  useEffect(() => {
    if (!slug || !user) return;
    setLoading(true);
    getCustomPage({ slug }).then(d => {
      setPageData(d);
      const init: Record<string, string> = {};
      d.fields.forEach(f => { init[f.fieldKey] = f.fieldType === 'checkbox' ? 'false' : ''; });
      setResponses(init);
    }).catch(() => toast.error('Failed to load page')).finally(() => setLoading(false));
  }, [slug, user]);

  if (isLoading || !user) return null;

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-10 max-w-2xl space-y-4">
        <Skeleton className="h-10 w-48 rounded-xl" />
        <Skeleton className="h-4 w-full rounded" />
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
      </div>
    );
  }

  if (!pageData?.page || !pageData.hasAccess) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <Lock size={48} className="mx-auto mb-4 text-muted-foreground/40" />
        <h1 className="text-xl font-bold mb-2">Access Restricted</h1>
        <p className="text-muted-foreground text-sm mb-6">
          {!pageData?.page ? 'This page does not exist or is not active.' : 'You don\'t have permission to view this page.'}
        </p>
        <Button variant="outline" onClick={() => navigate('/')}>Go Home</Button>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-md text-center">
        <div className="rounded-full w-16 h-16 bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 size={32} className="text-green-600" />
        </div>
        <h1 className="text-xl font-bold mb-2">Submitted!</h1>
        <p className="text-muted-foreground text-sm mb-6">Your response has been recorded. Thank you!</p>
        <div className="flex gap-3 justify-center">
          <Button variant="outline" onClick={() => { setSubmitted(false); setResponses(Object.fromEntries(pageData.fields.map(f => [f.fieldKey, f.fieldType === 'checkbox' ? 'false' : '']))); }}>Submit Again</Button>
          <Button onClick={() => navigate('/')}>Go Home</Button>
        </div>
      </div>
    );
  }

  const { page, fields } = pageData;

  const handleSubmit = async () => {
    // Validate required fields
    const missing = fields.filter(f => f.required && f.fieldType !== 'checkbox' && !responses[f.fieldKey]?.trim());
    if (missing.length > 0) { toast.error(`Please fill in: ${missing.map(f => f.fieldLabel).join(', ')}`); return; }
    setSubmitting(true);
    try {
      await submitCustomPageForm({ pageId: page.id, pageName: page.pageName, responses });
      setSubmitted(true);
    } catch { toast.error('Failed to submit. Please try again.'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      {/* Header */}
      <div className="mb-8">
        {page.icon && <span className="text-4xl mb-3 block">{page.icon}</span>}
        <h1 className="text-3xl font-bold">{page.pageName}</h1>
        {page.description && (
          <p className="text-muted-foreground mt-2 text-base leading-relaxed">{page.description}</p>
        )}
      </div>

      {fields.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          <p>This page has no fields yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="rounded-xl border border-border bg-card p-6 space-y-5">
            {fields.map(field => (
              <div key={field.id}>
                {field.fieldType !== 'checkbox' && (
                  <label className="block text-sm font-semibold mb-1.5">
                    {field.fieldLabel}
                    {field.required && <span className="text-destructive ml-1">*</span>}
                  </label>
                )}
                <FieldRenderer
                  field={field}
                  value={responses[field.fieldKey] ?? ''}
                  onChange={v => setResponses(prev => ({ ...prev, [field.fieldKey]: v }))}
                />
              </div>
            ))}
          </div>
          <Button className="w-full" size="lg" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit'}
          </Button>
        </div>
      )}
    </div>
  );
}
