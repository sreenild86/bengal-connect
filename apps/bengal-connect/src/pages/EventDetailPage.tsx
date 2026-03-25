import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getPublicEvents, getFormFields, registerForEvent, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetPublicEventsOutputType, GetFormFieldsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, MapPin, Users, ArrowLeft, CheckCircle2, Upload, ImageIcon } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { uploadFile } from 'zite-file-upload-sdk';

type Event = GetPublicEventsOutputType['events'][0];
type FormField = GetFormFieldsOutputType['fields'][0];

// Default fields when no custom form is linked
const DEFAULT_FIELDS: FormField[] = [
  { id: 'fullName', fieldKey: 'fullName', fieldLabel: 'Full Name', fieldType: 'Short Text', placeholder: 'Your full name', required: true },
  { id: 'email', fieldKey: 'email', fieldLabel: 'Email', fieldType: 'Email', placeholder: 'your@email.com', required: true },
  { id: 'phone', fieldKey: 'phone', fieldLabel: 'Phone (optional)', fieldType: 'Phone', placeholder: '+91 98765 43210', required: false },
];

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const [event, setEvent] = useState<Event | null>(null);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [formVisibility, setFormVisibility] = useState<'Public' | 'Members Only' | 'Draft' | null>(null);
  const [submitLabel, setSubmitLabel] = useState('Register Now');
  const [loading, setLoading] = useState(true);
  const [values, setValues] = useState<Record<string, string>>({});
  const [multiValues, setMultiValues] = useState<Record<string, string[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);

  const fetchEventData = useCallback(() => {
    trackTelemetry({ eventType: 'page_view', page: `/events/${id}`, userAgent: navigator.userAgent, referrer: document.referrer }).catch(() => {});
    getPublicEvents({}).then(async r => {
      const found = r.events.find(e => e.id === id) ?? null;
      setEvent(found);
      if (found?.registrationFormId) {
        try {
          const fRes = await getFormFields({ formId: found.registrationFormId });
          setFormVisibility((fRes.visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft');
          if (fRes.submitLabel) setSubmitLabel(fRes.submitLabel);
          setFormFields(fRes.fields.length > 0 ? fRes.fields : DEFAULT_FIELDS);
        } catch { setFormFields(DEFAULT_FIELDS); setFormVisibility('Public'); }
      } else {
        setFormFields(DEFAULT_FIELDS);
        setFormVisibility('Public');
      }
    }).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchEventData();
  }, [fetchEventData]);

  // Re-fetch form fields when tab regains focus (picks up admin changes)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchEventData();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchEventData]);

  const setValue = (key: string, val: string) => setValues(v => ({ ...v, [key]: val }));
  const toggleMulti = (key: string, opt: string) =>
    setMultiValues(v => { const cur = v[key] ?? []; return { ...v, [key]: cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt] }; });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    for (const f of formFields) {
      if (f.required && !values[f.fieldKey ?? '']?.trim() && (multiValues[f.fieldKey ?? ''] ?? []).length === 0) {
        toast.error(`"${f.fieldLabel}" is required.`); return;
      }
    }
    const fieldValues: Record<string, string> = {};
    for (const f of formFields) {
      const key = f.fieldKey ?? '';
      fieldValues[key] = f.fieldType === 'Multi Select'
        ? (multiValues[key] ?? []).join(', ')
        : (values[key] ?? '');
    }
    setSubmitting(true);
    try {
      const res = await registerForEvent({ eventId: id, fieldValues });
      if (res.success) { setRegistered(true); toast.success(res.message); }
      else toast.error(res.message);
    } catch { toast.error('Registration failed. Please try again.'); }
    finally { setSubmitting(false); }
  };

  if (loading) return <div className="container mx-auto px-4 py-10 max-w-3xl space-y-4"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-40 rounded-xl" /></div>;
  if (!event) return (
    <div className="container mx-auto px-4 py-20 text-center">
      <p className="text-muted-foreground">Event not found.</p>
      <Button asChild variant="link" className="mt-2"><Link to="/events">Back to Events</Link></Button>
    </div>
  );

  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/events" className="flex items-center gap-1"><ArrowLeft size={15} />Back to Events</Link>
      </Button>

      {event.coverImageUrl && <img src={event.coverImageUrl} alt={event.eventTitle} className="w-full h-64 object-cover rounded-xl mb-6" />}
      <h1 className="text-3xl font-bold mb-3">{event.eventTitle}</h1>
      <div className="flex flex-wrap gap-4 text-sm font-bold mb-6">
        {event.location && <span className="flex items-center gap-1"><MapPin size={15} />{event.location}</span>}
        {event.eventDate && <span className="flex items-center gap-1"><CalendarDays size={15} />{format(new Date(event.eventDate), 'MMMM d, yyyy · h:mm a')}</span>}
        {event.maxAttendees && <span className="flex items-center gap-1"><Users size={15} />Max {event.maxAttendees} attendees</span>}
      </div>
      {event.description && <p className="text-md font-bold mb-8 leading-relaxed whitespace-pre-line">{event.description}</p>}

      <Card>
        <CardHeader><CardTitle className="text-lg">Register for this Event</CardTitle></CardHeader>
        <CardContent>
          {formVisibility === 'Draft' ? (
            <div className="flex flex-col items-center py-6 gap-3 text-center text-muted-foreground">
              <span className="text-4xl">📝</span>
              <p className="font-medium">Registration is not available yet.</p>
              <p className="text-sm">Please check back later.</p>
            </div>
          ) : formVisibility === 'Members Only' && !authLoading && !user ? (
            <div className="flex flex-col items-center py-6 gap-3 text-center">
              <span className="text-4xl">🔐</span>
              <p className="font-semibold">Members Only</p>
              <p className="text-muted-foreground text-sm">Sign in to register for this event.</p>
              <Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>Sign In to Register</Button>
            </div>
          ) : registered ? (
            <div className="flex flex-col items-center py-6 gap-3 text-center">
              <CheckCircle2 size={48} className="text-primary" />
              <p className="font-semibold text-lg">You're registered!</p>
              <p className="text-muted-foreground text-sm">We look forward to seeing you there.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {formFields.map(field => (
                <DynamicField
                  key={field.id}
                  field={field}
                  value={values[field.fieldKey ?? ''] ?? ''}
                  multiValue={multiValues[field.fieldKey ?? ''] ?? []}
                  onChange={val => setValue(field.fieldKey ?? '', val)}
                  onToggle={opt => toggleMulti(field.fieldKey ?? '', opt)}
                />
              ))}
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Registering...' : submitLabel}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function UploadScreenshotField({ id, label, placeholder, value, onChange }: {
  id: string; label: React.ReactNode; placeholder: string;
  value: string; onChange: (v: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(value || null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file.'); return; }
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setPreview(fileUrl);
      onChange(fileUrl);
      toast.success('Screenshot uploaded!');
    } catch { toast.error('Upload failed. Please try again.'); }
    finally { setUploading(false); }
  };

  return (
    <div className="space-y-2">
      {label}
      <label
        htmlFor={id}
        className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-6 cursor-pointer transition-colors ${uploading ? 'opacity-60 pointer-events-none' : 'hover:bg-muted/40 border-border'}`}
      >
        {preview ? (
          <div className="w-full flex flex-col items-center gap-2">
            <img src={preview} alt="Uploaded screenshot" className="max-h-48 rounded-lg object-contain border border-border" />
            <span className="text-xs text-muted-foreground">Click to replace</span>
          </div>
        ) : (
          <>
            {uploading
              ? <Upload size={28} className="text-primary animate-bounce" />
              : <ImageIcon size={28} className="text-muted-foreground" />}
            <span className="text-sm font-medium text-muted-foreground">
              {uploading ? 'Uploading...' : (placeholder || 'Click to upload a screenshot')}
            </span>
            <span className="text-xs text-muted-foreground">PNG, JPG, GIF — up to 25MB</span>
          </>
        )}
        <input id={id} type="file" accept="image/*" className="sr-only" onChange={handleFile} />
      </label>
    </div>
  );
}

function DynamicField({ field, value, multiValue, onChange, onToggle }: {
  field: FormField; value: string; multiValue: string[];
  onChange: (v: string) => void; onToggle: (opt: string) => void;
}) {
  const id = field.fieldKey ?? field.id;
  const lbl = <Label htmlFor={id}>{field.fieldLabel}{field.required && <span className="text-destructive ml-1">*</span>}</Label>;
  const ph = field.placeholder ?? '';
  const opts = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

  switch (field.fieldType) {
    case 'Email':
      return <div className="space-y-1.5">{lbl}<Input id={id} type="email" placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Phone':
      return <div className="space-y-1.5">{lbl}<Input id={id} type="tel" placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Date':
      return <div className="space-y-1.5">{lbl}<Input id={id} type="date" value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Long Text':
      return <div className="space-y-1.5">{lbl}<Textarea id={id} rows={3} placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Number':
      return <div className="space-y-1.5">{lbl}<Input id={id} type="number" placeholder={ph || '0'} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Upload Screenshot':
      return <UploadScreenshotField id={id} label={lbl} placeholder={ph} value={value} onChange={onChange} />;
    case 'Dropdown Select':
      return (
        <div className="space-y-1.5">{lbl}
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger><SelectValue placeholder={ph || 'Select an option'} /></SelectTrigger>
            <SelectContent>{opts.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      );
    case 'Multi Select':
      return (
        <div className="space-y-2">{lbl}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {opts.map(opt => (
              <label key={opt} className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer text-sm transition-colors ${multiValue.includes(opt) ? 'bg-primary/10 border-primary' : 'border-border hover:bg-muted/50'}`}>
                <Checkbox checked={multiValue.includes(opt)} onCheckedChange={() => onToggle(opt)} />{opt}
              </label>
            ))}
          </div>
        </div>
      );
    default:
      return <div className="space-y-1.5">{lbl}<Input id={id} type="text" placeholder={ph} value={value} onChange={e => onChange(e.target.value)} /></div>;
  }
}
