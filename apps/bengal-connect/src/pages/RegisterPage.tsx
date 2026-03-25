import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getFormFields, registerMember } from 'zite-endpoints-sdk';
import type { GetFormFieldsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Users, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];

// Keys that map directly to Members table columns
const CORE_KEYS = new Set(['fullName', 'email', 'phone', 'dateOfBirth', 'hometown', 'neighborhoodInBengaluru', 'profession', 'aboutMe', 'interests']);

export default function RegisterPage() {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [fields, setFields] = useState<FormField[]>([]);
  const [loadingFields, setLoadingFields] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [multiValues, setMultiValues] = useState<Record<string, string[]>>({});

  // Redirect signed-in users to their profile instead
  useEffect(() => {
    if (!authLoading && user) navigate('/profile', { replace: true });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    getFormFields({ formType: 'Member Registration' })
      .then(res => setFields(res.fields))
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, []);

  const setValue = (key: string, val: string) => setValues(v => ({ ...v, [key]: val }));
  const toggleMulti = (key: string, opt: string) =>
    setMultiValues(v => { const cur = v[key] ?? []; return { ...v, [key]: cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt] }; });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const f of fields) {
      if (f.required && !values[f.fieldKey ?? '']?.trim() && (multiValues[f.fieldKey ?? ''] ?? []).length === 0) {
        toast.error(`"${f.fieldLabel}" is required.`); return;
      }
    }
    setLoading(true);
    try {
      const customFields: Record<string, string> = {};
      for (const f of fields) {
        const key = f.fieldKey ?? '';
        if (!CORE_KEYS.has(key)) {
          const val = f.fieldType === 'Multi Select' ? (multiValues[key] ?? []).join(', ') : (values[key] ?? '');
          if (val) customFields[key] = val;
        }
      }
      await registerMember({
        fullName: values['fullName'] ?? '',
        email: values['email'] ?? '',
        phone: values['phone'],
        dateOfBirth: values['dateOfBirth'],
        hometown: values['hometown'],
        neighborhoodInBengaluru: values['neighborhoodInBengaluru'],
        profession: values['profession'],
        aboutMe: values['aboutMe'],
        interests: multiValues['interests'],
        customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
      });
      setSubmitted(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally { setLoading(false); }
  };

  // While checking auth or if user is signed in, show a redirect screen
  if (authLoading || user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-sm space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-2">
            <UserCheck size={28} className="text-primary" />
          </div>
          <h2 className="text-xl font-semibold">Already signed in</h2>
          <p className="text-muted-foreground text-sm">Redirecting you to your profile…</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <CheckCircle2 size={64} className="text-primary mx-auto mb-4" />
          <h2 className="text-3xl font-bold mb-2">আপনাকে স্বাগতম! 🎉</h2>
          <p className="text-muted-foreground mb-2 text-lg">Thank you for registering!</p>
          <p className="text-muted-foreground mb-8">Your application is under review. We'll get back to you soon.</p>
          <Button asChild>
            <Link to="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t" className="font-bold flex items-center gap-0">
              <span>Join our Bongo Buddies</span><img
                src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/R70axAleAmKXkYBT24rLKU2fF54VqdsK_WhatsApp_logo_on_transparent_background.png"
                alt="Join Bongo Buddies Group"
                className="w-10 h-10 object-cover"
              />
              <span>Group!</span>
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
          <Users size={28} className="text-primary" />
        </div>
        <h1 className="text-3xl font-bold mb-2">Join BBB Community</h1>
        <p className="text-muted-foreground">বঙ্গ বাডিজ ইন বেঙ্গালুরু — Register as a new member</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Member Registration</CardTitle>
          <CardDescription>Fill in your details and we'll welcome you to the community!</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingFields ? (
            <div className="space-y-4">{Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {fields.map(field => (
                <FieldRenderer key={field.id} field={field}
                  value={values[field.fieldKey ?? ''] ?? ''}
                  multiValue={multiValues[field.fieldKey ?? ''] ?? []}
                  onChange={val => setValue(field.fieldKey ?? '', val)}
                  onToggle={opt => toggleMulti(field.fieldKey ?? '', opt)}
                />
              ))}
              <div className="pt-2">
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? 'Submitting...' : 'Register Now 🌿'}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FieldRenderer({ field, value, multiValue, onChange, onToggle }: {
  field: FormField; value: string; multiValue: string[];
  onChange: (v: string) => void; onToggle: (opt: string) => void;
}) {
  const id = field.fieldKey ?? field.id;
  const label = <Label htmlFor={id}>{field.fieldLabel}{field.required && <span className="text-destructive ml-1">*</span>}</Label>;
  const placeholder = field.placeholder ?? '';
  const options = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

  switch (field.fieldType) {
    case 'Email': return <div className="space-y-1.5">{label}<Input id={id} type="email" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Phone': return <div className="space-y-1.5">{label}<Input id={id} type="tel" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Date': return <div className="space-y-1.5">{label}<Input id={id} type="date" value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Long Text': return <div className="space-y-1.5">{label}<Textarea id={id} rows={3} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Dropdown Select':
      return (
        <div className="space-y-1.5">{label}
          <Select value={value} onValueChange={onChange}>
            <SelectTrigger><SelectValue placeholder={placeholder || 'Select an option'} /></SelectTrigger>
            <SelectContent>{options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      );
    case 'Multi Select':
      return (
        <div className="space-y-2">{label}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {options.map(opt => (
              <label key={opt} className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer text-sm transition-colors ${multiValue.includes(opt) ? 'bg-primary/10 border-primary' : 'border-border hover:bg-muted/50'}`}>
                <Checkbox checked={multiValue.includes(opt)} onCheckedChange={() => onToggle(opt)} />{opt}
              </label>
            ))}
          </div>
        </div>
      );
    default: return <div className="space-y-1.5">{label}<Input id={id} type="text" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
  }
}
