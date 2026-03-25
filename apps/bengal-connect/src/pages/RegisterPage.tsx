import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getFormFields, registerMember, verifyAndApproveMember } from 'zite-endpoints-sdk';
import type { GetFormFieldsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Users, Mail, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];
const CORE_KEYS = new Set(['fullName', 'email', 'phone', 'dateOfBirth', 'hometown', 'neighborhoodInBengaluru', 'profession', 'aboutMe', 'interests']);

export default function RegisterPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isVerifyAction = searchParams.get('action') === 'verify';

  const [fields, setFields] = useState<FormField[]>([]);
  const [loadingFields, setLoadingFields] = useState(true);
  const [loading, setLoading] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [multiValues, setMultiValues] = useState<Record<string, string[]>>({});

  // Post-submit: waiting for user to click magic link
  const [awaitingVerification, setAwaitingVerification] = useState(false);

  // Post-verification states
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{ approved: boolean; alreadyApproved: boolean; message: string } | null>(null);

  // Redirect signed-in users — UNLESS they're returning from email verification
  useEffect(() => {
    if (!authLoading && user && !isVerifyAction) {
      navigate('/profile', { replace: true });
    }
  }, [authLoading, user, isVerifyAction, navigate]);

  // When user lands back authenticated with ?action=verify, call verification endpoint
  useEffect(() => {
    if (!authLoading && user && isVerifyAction && !verifyResult) {
      setVerifying(true);
      verifyAndApproveMember({})
        .then(res => setVerifyResult(res))
        .catch(() => setVerifyResult({ approved: false, alreadyApproved: false, message: 'Verification failed. Please contact support.' }))
        .finally(() => setVerifying(false));
    }
  }, [authLoading, user, isVerifyAction, verifyResult]);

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

        setAwaitingVerification(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Registration failed. Please try again.');
      setLoading(false);
    }
  };

  // ── Loading / redirect guard ─────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── Returning from magic link: verifying ─────────────────────────────────
  if (isVerifyAction && user) {
    if (verifying || !verifyResult) {
      return (
        <div className="min-h-[70vh] flex items-center justify-center px-4">
          <div className="text-center max-w-sm space-y-4">
            <Loader2 size={48} className="animate-spin text-primary mx-auto" />
            <h2 className="text-xl font-semibold">Verifying your email…</h2>
            <p className="text-muted-foreground text-sm">Just a moment while we approve your membership.</p>
          </div>
        </div>
      );
    }

    if (verifyResult.approved) {
      return (
        <div className="min-h-[70vh] flex items-center justify-center px-4">
          <div className="text-center max-w-md space-y-4">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mx-auto">
              <ShieldCheck size={40} className="text-primary" />
            </div>
            <h2 className="text-3xl font-bold">আপনাকে স্বাগতম! 🎉</h2>
            <p className="text-lg font-medium text-foreground">
              {verifyResult.alreadyApproved ? 'Your membership is already active!' : 'Email verified — you\'re now an approved member!'}
            </p>
            <p className="text-muted-foreground text-sm">
              Welcome to Bongo Buddies Bengaluru. Join our community group below!
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Button asChild>
                <Link to="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t" className="font-bold flex items-center gap-1">
                  <span>Join Bongo Buddies</span>
                  <img
                    src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/R70axAleAmKXkYBT24rLKU2fF54VqdsK_WhatsApp_logo_on_transparent_background.png"
                    alt="WhatsApp"
                    className="w-8 h-8 object-contain"
                  />
                  <span>Group!</span>
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/profile">View My Profile</Link>
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // Verification failed / rejected / pending
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-sm space-y-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mx-auto">
            <AlertCircle size={32} className="text-destructive" />
          </div>
          <h2 className="text-xl font-semibold">Verification Issue</h2>
          <p className="text-muted-foreground text-sm">{verifyResult.message}</p>
          <Button asChild variant="outline"><Link to="/">Go Home</Link></Button>
        </div>
      </div>
    );
  }

  // ── Post-submit: prompt user to verify via sign-in ──────────────────────
  if (awaitingVerification) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-md space-y-5">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mx-auto">
            <Mail size={36} className="text-primary" />
          </div>
          <h2 className="text-2xl font-bold">One last step — verify your email</h2>
          <p className="text-muted-foreground">
            Your registration details have been saved. To complete sign-up and get instantly approved,{' '}
            you need to verify your email address:
          </p>

          <div className="bg-muted/60 border border-border rounded-xl p-4 text-sm text-left space-y-2">
            <p className="flex items-start gap-2">
              <span className="font-bold text-primary shrink-0">1.</span>
              Click the button below — you'll be taken to the sign-in page.
            </p>
            <p className="flex items-start gap-2">
              <span className="font-bold text-primary shrink-0">2.</span>
              Enter your email:{' '}
              <span className="font-semibold text-foreground break-all">{values['email']}</span>
            </p>
            <p className="flex items-start gap-2">
              <span className="font-bold text-primary shrink-0">3.</span>
              Click the magic link sent to your inbox — your membership will be instantly approved!
            </p>
          </div>

          <Button
            size="lg"
            className="w-full"
            onClick={() =>
              loginWithRedirect({
                redirectUrl: `${window.location.origin}/register?action=verify`,
              })
            }
          >
            <Mail size={16} className="mr-2" />
            Verify Email & Activate Membership
          </Button>

          <p className="text-xs text-muted-foreground">
            📬 After clicking the magic link, check your spam folder if you don't see it within a minute.
          </p>
        </div>
      </div>
    );
  }

  // ── Registration Form ────────────────────────────────────────────────────
  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
          <Users size={28} className="text-primary" />
        </div>
        <h1 className="text-3xl font-bold mb-2">Join BBB Community</h1>
        <p className="text-muted-foreground">বঙ্গ বাডিজ ইন বেঙ্গালুরু — Register as a new member</p>
      </div>

      {/* Email verification notice */}
      <div className="flex items-start gap-3 bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 mb-6 text-sm text-muted-foreground">
        <ShieldCheck size={16} className="text-primary mt-0.5 shrink-0" />
        <span>Your email will be verified via a magic link after you submit. Upon verification, your membership is <strong className="text-foreground">instantly approved</strong>.</span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Member Registration</CardTitle>
          <CardDescription>Fill in your details and we'll send a verification link to your email.</CardDescription>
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
                  {loading ? (
                    <span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Saving & sending verification…</span>
                  ) : (
                    'Register & Verify Email 🌿'
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground mt-4">
        Already registered?{' '}
        <button className="underline hover:text-primary" onClick={() => loginWithRedirect()}>Sign in here</button>
      </p>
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
