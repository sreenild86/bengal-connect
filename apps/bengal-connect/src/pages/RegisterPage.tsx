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
import { Users, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];
const CORE_KEYS = new Set(['fullName', 'email', 'phone', 'dateOfBirth', 'hometown', 'neighborhoodInBengaluru', 'profession', 'aboutMe', 'interests']);
// These fields are always required regardless of DB form config
const ALWAYS_REQUIRED = new Set(['fullName', 'email', 'phone', 'hometown']);

// Hardcoded core fields — used as the guaranteed base when DB form hasn't been seeded.
// These are ALWAYS shown in the registration form so sign-up never renders blank.
const FALLBACK_CORE_FIELDS: FormField[] = [
  { id: 'core-fullName',       fieldLabel: 'Full Name',                   fieldKey: 'fullName',                fieldType: 'Short Text',   placeholder: 'Arjun Bandyopadhyay',         required: true,  isCore: true, sortOrder: 1 },
  { id: 'core-email',          fieldLabel: 'Email',                       fieldKey: 'email',                   fieldType: 'Email',        placeholder: 'arjun@example.com',           required: true,  isCore: true, sortOrder: 2 },
  { id: 'core-phone',          fieldLabel: 'Phone Number',                fieldKey: 'phone',                   fieldType: 'Phone',        placeholder: '+91 98765 43210',             required: true,  isCore: true, sortOrder: 3 },
  { id: 'core-dob',            fieldLabel: 'Date of Birth',               fieldKey: 'dateOfBirth',             fieldType: 'Date',         placeholder: '',                            required: false, isCore: true, sortOrder: 4 },
  { id: 'core-hometown',       fieldLabel: 'Hometown (in Bengal)',        fieldKey: 'hometown',                fieldType: 'Short Text',   placeholder: 'Kolkata, Dhaka, Siliguri…',   required: true,  isCore: true, sortOrder: 5 },
  { id: 'core-neighborhood',   fieldLabel: 'Neighborhood in Bengaluru',   fieldKey: 'neighborhoodInBengaluru', fieldType: 'Short Text',   placeholder: 'Indiranagar, Koramangala…',   required: false, isCore: true, sortOrder: 6 },
  { id: 'core-profession',     fieldLabel: 'Profession',                  fieldKey: 'profession',              fieldType: 'Short Text',   placeholder: 'Software Engineer, Teacher…', required: false, isCore: true, sortOrder: 7 },
  { id: 'core-aboutMe',        fieldLabel: 'About Me',                    fieldKey: 'aboutMe',                 fieldType: 'Long Text',    placeholder: 'Tell us a little about yourself…', required: false, isCore: true, sortOrder: 8 },
  { id: 'core-interests',      fieldLabel: 'Interests',                   fieldKey: 'interests',               fieldType: 'Multi Select', placeholder: '',                            required: false, isCore: true, sortOrder: 9,
    options: 'Music,Dance,Food & Cooking,Sports,Literature,Art & Culture,Travel,Volunteering' },
];

/** Merge DB fields with fallback core fields.
 *  - DB fields take precedence (respects admin customisations to labels, order, etc.)
 *  - Any core field missing from DB is injected from the fallback
 *  - phone + hometown are always forced to required: true
 */
function buildFormFields(dbFields: FormField[]): FormField[] {
  const dbKeyMap = new Map(dbFields.map(f => [f.fieldKey ?? '', f]));
  // Apply always-required override on DB fields
  const processed = dbFields.map(f =>
    ALWAYS_REQUIRED.has(f.fieldKey ?? '') ? { ...f, required: true } : f
  );
  // Inject missing core fields
  const missing = FALLBACK_CORE_FIELDS.filter(f => !dbKeyMap.has(f.fieldKey ?? ''));
  return [...processed, ...missing].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
}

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
  const [redirecting, setRedirecting] = useState(false);

  // Post-verification states
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    approved: boolean; alreadyApproved: boolean; message: string;
    needsRegistration?: boolean; missingField?: string;
  } | null>(null);

  // ── Redirect ONLY approved members to profile ─────────────────────────────
  // Users who signed in but haven't registered yet stay here to fill the form.
  // This prevents the profile → register redirect loop.
  useEffect(() => {
    if (!authLoading && user && !isVerifyAction) {
      if (user.role === 'Member' || user.role === 'Admin') {
        navigate('/profile', { replace: true });
      }
      // Users with no role (not yet approved) can stay and complete registration
    }
  }, [authLoading, user, isVerifyAction, navigate]);

  // ── Call verification endpoint when returning from magic link ─────────────
  useEffect(() => {
    if (!authLoading && user && isVerifyAction && !verifyResult) {
      setVerifying(true);
      verifyAndApproveMember({})
        .then(res => setVerifyResult(res))
        .catch(() => setVerifyResult({ approved: false, alreadyApproved: false, message: 'Verification failed. Please contact support.' }))
        .finally(() => setVerifying(false));
    }
  }, [authLoading, user, isVerifyAction, verifyResult]);

  // ── Load form fields ──────────────────────────────────────────────────────
  // Always guarantee core fields (phone, hometown, etc.) appear even if the DB
  // form hasn't been seeded yet by the admin.
  useEffect(() => {
    getFormFields({ formType: 'Member Registration' })
      .then(res => setFields(buildFormFields(res.fields)))
      .catch(() => setFields(FALLBACK_CORE_FIELDS))
      .finally(() => setLoadingFields(false));
  }, []);

  // ── Pre-fill auth user data when logged in but unregistered ───────────────
  useEffect(() => {
    if (user && !isVerifyAction) {
      if (user.email) setValue('email', user.email);
      const autoName = [user.firstName, user.lastName].filter(Boolean).join(' ');
      if (autoName) setValue('fullName', autoName);
    }
  }, [user, isVerifyAction]);

  const setValue = (key: string, val: string) => setValues(v => ({ ...v, [key]: val }));
  const toggleMulti = (key: string, opt: string) =>
    setMultiValues(v => { const cur = v[key] ?? []; return { ...v, [key]: cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt] }; });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate form-field-configured required fields
    for (const f of fields) {
      if (f.required && !values[f.fieldKey ?? '']?.trim() && (multiValues[f.fieldKey ?? ''] ?? []).length === 0) {
        toast.error(`"${f.fieldLabel}" is required.`); return;
      }
    }

    // Always enforce mandatory fields regardless of DB config
    if (!values['phone']?.trim()) { toast.error('"Phone Number" is required.'); return; }
    if (!values['hometown']?.trim()) { toast.error('"Hometown" is required.'); return; }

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

      // If the user is already authenticated (e.g. they clicked a magic link earlier
      // and were redirected here to complete registration), skip sending another magic
      // link and go straight to the verification step.
      if (user) {
        setVerifyResult(null); // reset so the verify effect re-runs
        navigate('/register?action=verify', { replace: true });
        return;
      }

      // Not yet authenticated — send magic link to verify email
      setRedirecting(true);
      loginWithRedirect({
        redirectUrl: `${window.location.origin}/register?action=verify`,
      });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Registration failed. Please try again.');
      setLoading(false);
    }
  };

  // ── Auth loading ──────────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 size={28} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── Returning from magic link: verifying ──────────────────────────────────
  if (isVerifyAction && user) {
    if (verifying || !verifyResult) {
      return (
        <div className="min-h-[70vh] flex items-center justify-center px-4">
          <div className="text-center max-w-sm space-y-4">
            <Loader2 size={48} className="animate-spin text-primary mx-auto" />
            <h2 className="text-xl font-semibold">Verifying your email…</h2>
            <p className="text-muted-foreground text-sm">Just a moment while we activate your membership.</p>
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
              {verifyResult.alreadyApproved ? 'Your membership is already active!' : "Email verified — you're now an approved member!"}
            </p>
            <p className="text-muted-foreground text-sm">
              Welcome to Bongo Buddies Bengaluru. You can now complete your profile and join our community group!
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
                <Link to="/profile">Complete My Profile</Link>
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // Verification blocked — missing registration or required fields
    if (verifyResult.needsRegistration) {
      return (
        <div className="min-h-[70vh] flex items-center justify-center px-4">
          <div className="text-center max-w-md space-y-5">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-100 mx-auto">
              <AlertCircle size={32} className="text-amber-600" />
            </div>
            <h2 className="text-xl font-semibold">Registration Incomplete</h2>
            {verifyResult.missingField ? (
              <p className="text-muted-foreground text-sm">
                The required field <strong className="text-foreground">"{verifyResult.missingField}"</strong> was missing.
                Please go back and fill in all required fields.
              </p>
            ) : (
              <p className="text-muted-foreground text-sm">
                Please complete the member registration form before your account can be activated.
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
              <Button asChild>
                <Link to="/register">Complete Registration</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/">Go Home</Link>
              </Button>
            </div>
          </div>
        </div>
      );
    }

    // Rejected / pending admin review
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

  // ── Redirecting to auth for magic link (only for unauthenticated users) ──
  if (redirecting) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-sm space-y-4">
          <Loader2 size={48} className="animate-spin text-primary mx-auto" />
          <h2 className="text-xl font-semibold">Registration saved!</h2>
          <p className="text-muted-foreground text-sm">
            Sending a magic link to{' '}
            <span className="font-semibold text-foreground">{values['email']}</span>…
          </p>
          <p className="text-xs text-muted-foreground">Check your inbox and click the link to activate your membership.</p>
        </div>
      </div>
    );
  }

  // ── Activating membership (authenticated user just saved registration) ────
  if (loading && user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-sm space-y-4">
          <Loader2 size={48} className="animate-spin text-primary mx-auto" />
          <h2 className="text-xl font-semibold">Saving your details…</h2>
          <p className="text-muted-foreground text-sm">Activating your membership.</p>
        </div>
      </div>
    );
  }

  // ── Registration Form ─────────────────────────────────────────────────────
  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
          <Users size={28} className="text-primary" />
        </div>
        <h1 className="text-3xl font-bold mb-2">Join BBB Community</h1>
        <p className="text-muted-foreground">বঙ্গ বাডিজ ইন বেঙ্গালুরু — Register as a new member</p>
      </div>

      {/* Mandatory fields notice */}
      <div className="flex items-start gap-3 bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 mb-4 text-sm text-muted-foreground">
        <ShieldCheck size={16} className="text-primary mt-0.5 shrink-0" />
        <span>
          Fields marked <span className="text-destructive font-bold">*</span> are <strong className="text-foreground">required</strong>.
          After submitting, a <strong className="text-foreground">magic link</strong> will be sent to your email to activate your membership.
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Member Registration</CardTitle>
          <CardDescription>Fill in your details to join the Bongo Buddies community.</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingFields ? (
            <div className="space-y-4">{Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}</div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {fields.map(field => {
                // buildFormFields already applied required:true for phone/hometown
                const isEmailLocked = field.fieldKey === 'email' && !!user?.email;
                return (
                  <FieldRenderer
                    key={field.id}
                    field={field}
                    value={values[field.fieldKey ?? ''] ?? ''}
                    multiValue={multiValues[field.fieldKey ?? ''] ?? []}
                    onChange={val => setValue(field.fieldKey ?? '', val)}
                    onToggle={opt => toggleMulti(field.fieldKey ?? '', opt)}
                    disabled={isEmailLocked}
                  />
                );
              })}
              <div className="pt-2">
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? (
                    <span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Saving your details…</span>
                  ) : (
                    'Register — Get Magic Link 🌿'
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground mt-4">
        Already a member?{' '}
        <button className="underline hover:text-primary" onClick={() => loginWithRedirect()}>Sign in here</button>
      </p>
    </div>
  );
}

function FieldRenderer({ field, value, multiValue, onChange, onToggle, disabled }: {
  field: FormField & { required?: boolean }; value: string; multiValue: string[];
  onChange: (v: string) => void; onToggle: (opt: string) => void;
  disabled?: boolean;
}) {
  const id = field.fieldKey ?? field.id;
  const label = (
    <Label htmlFor={id}>
      {field.fieldLabel}
      {field.required && <span className="text-destructive ml-1">*</span>}
    </Label>
  );
  const placeholder = field.placeholder ?? '';
  const options = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

  switch (field.fieldType) {
    case 'Email':
      return (
        <div className="space-y-1.5">{label}
          <Input id={id} type="email" placeholder={placeholder} value={value}
            onChange={e => onChange(e.target.value)} disabled={disabled}
            className={disabled ? 'bg-muted/40' : ''} />
          {disabled && <p className="text-xs text-muted-foreground">Using your sign-in email</p>}
        </div>
      );
    case 'Phone':
      return <div className="space-y-1.5">{label}<Input id={id} type="tel" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Date':
      return <div className="space-y-1.5">{label}<Input id={id} type="date" value={value} onChange={e => onChange(e.target.value)} /></div>;
    case 'Long Text':
      return <div className="space-y-1.5">{label}<Textarea id={id} rows={3} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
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
    default:
      return <div className="space-y-1.5">{label}<Input id={id} type="text" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} /></div>;
  }
}
