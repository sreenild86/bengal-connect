import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import {
  registerMember, getFormFields, getMyProfile,
  verifyAndApproveMember, getApprovedMemberNames,
} from 'zite-endpoints-sdk';
import type { GetFormFieldsOutputType, GetApprovedMemberNamesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];
type ApprovedMember = GetApprovedMemberNamesOutputType['members'][0];

const INDIAN_PHONE_REGEX = /^(\+91|0)?[6-9][0-9]{9}$/;
function validateIndianPhone(v: string) {
  return INDIAN_PHONE_REGEX.test(v.replace(/[\s\-().]/g, ''));
}

/* ── Sub-renderers ── */

function RadioField({ field, value, onChange }: { field: FormField; value: string; onChange: (v: string) => void }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  if (!opts.length) return null;
  return (
    <div className="flex flex-col gap-2.5">
      {opts.map(opt => (
        <label key={opt} className="flex items-center gap-3 cursor-pointer group">
          <div
            onClick={() => onChange(opt)}
            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${value === opt ? 'border-primary bg-primary' : 'border-muted-foreground/40 group-hover:border-primary'}`}
          >
            {value === opt && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
          </div>
          <span className="text-sm">{opt}</span>
        </label>
      ))}
    </div>
  );
}

function MultiSelectPills({ field, value, onChange }: { field: FormField; value: string[]; onChange: (v: string[]) => void }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  const toggle = (opt: string) =>
    onChange(value.includes(opt) ? value.filter(x => x !== opt) : [...value, opt]);
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map(opt => (
        <button key={opt} type="button" onClick={() => toggle(opt)}
          className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${value.includes(opt) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
          {opt}
        </button>
      ))}
    </div>
  );
}

function DropdownField({ field, value, onChange }: { field: FormField; value: string; onChange: (v: string) => void }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map(opt => (
        <button key={opt} type="button" onClick={() => onChange(value === opt ? '' : opt)}
          className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${value === opt ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
          {opt}
        </button>
      ))}
    </div>
  );
}

function MemberPickerField({ value, onChange, members }: { value: string[]; onChange: (v: string[]) => void; members: ApprovedMember[] }) {
  const [search, setSearch] = useState('');
  const filtered = members.filter(m => m.fullName.toLowerCase().includes(search.toLowerCase()));
  const toggle = (name: string) =>
    onChange(value.includes(name) ? value.filter(v => v !== name) : [...value, name]);
  return (
    <div className="space-y-2">
      <Input placeholder="Search members..." value={search} onChange={e => setSearch(e.target.value)} className="h-8 text-sm" />
      <div className="border rounded-lg max-h-40 overflow-y-auto divide-y divide-border">
        {!filtered.length ? (
          <p className="text-xs text-muted-foreground text-center py-3">No members found</p>
        ) : filtered.map(m => (
          <label key={m.id} className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-muted/40 transition-colors">
            <div onClick={() => toggle(m.fullName)}
              className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${value.includes(m.fullName) ? 'border-primary bg-primary' : 'border-muted-foreground/40'}`}>
              {value.includes(m.fullName) && <svg className="w-2.5 h-2.5 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
            </div>
            <span className="text-sm">{m.fullName}</span>
          </label>
        ))}
      </div>
      {value.length > 0 && <p className="text-xs text-muted-foreground">{value.length} selected: {value.join(', ')}</p>}
    </div>
  );
}

/* ── Unified field renderer ── */
function FieldRenderer({
  field, strValue, arrValue, onStr, onArr,
  members, isEmailLocked, phoneError, onPhoneChange,
}: {
  field: FormField;
  strValue: string;
  arrValue: string[];
  onStr: (v: string) => void;
  onArr: (v: string[]) => void;
  members: ApprovedMember[];
  isEmailLocked: boolean;
  phoneError: string;
  onPhoneChange?: (v: string) => void;
}) {
  const key = field.fieldKey ?? field.id;
  const isPhone = key === 'phone';
  const isEmail = key === 'email';

  const label = (
    <Label className="text-sm font-medium">
      {field.fieldLabel}
      {field.required && <span className="text-destructive ml-1">*</span>}
    </Label>
  );

  let input: React.ReactNode;

  if (field.fieldType === 'Radio Select') {
    input = <RadioField field={field} value={strValue} onChange={onStr} />;
  } else if (field.fieldType === 'Multi Select') {
    input = <MultiSelectPills field={field} value={arrValue} onChange={onArr} />;
  } else if (field.fieldType === 'Dropdown Select') {
    input = <DropdownField field={field} value={strValue} onChange={onStr} />;
  } else if (field.fieldType === 'Member Multi Select') {
    input = <MemberPickerField value={arrValue} onChange={onArr} members={members} />;
  } else if (field.fieldType === 'Long Text') {
    input = (
      <Textarea rows={3} placeholder={field.placeholder ?? ''} value={strValue}
        onChange={e => onStr(e.target.value)} required={field.required} />
    );
  } else {
    // Short Text, Email, Phone, Date, Number
    const inputType = field.fieldType === 'Email' ? 'email'
      : field.fieldType === 'Phone' ? 'tel'
      : field.fieldType === 'Date' ? 'date'
      : field.fieldType === 'Number' ? 'number'
      : 'text';

    if (isEmail && isEmailLocked) {
      input = <Input type="email" value={strValue} disabled className="bg-muted/40" />;
    } else if (isPhone) {
      input = (
        <>
          <Input
            type="tel"
            placeholder="+91 98765 43210"
            value={strValue}
            onChange={e => onPhoneChange?.(e.target.value)}
            required={field.required}
            className={phoneError ? 'border-destructive focus-visible:ring-destructive' : ''}
          />
          {phoneError
            ? <p className="text-xs text-destructive mt-1">{phoneError}</p>
            : strValue && validateIndianPhone(strValue)
              ? <p className="text-xs text-green-600 mt-1">✓ Valid Indian number</p>
              : null}
        </>
      );
    } else {
      input = (
        <Input type={inputType} placeholder={field.placeholder ?? ''} value={strValue}
          onChange={e => onStr(e.target.value)} required={field.required} />
      );
    }
  }

  return (
    <div className="space-y-2">
      {label}
      {input}
    </div>
  );
}

function RegisterSkeleton() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-xl space-y-4">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-4 w-80" />
      <div className="space-y-4 mt-6">{Array(6).fill(0).map((_, i) => <Skeleton key={i} className="h-12 rounded-xl" />)}</div>
    </div>
  );
}

/* ── Main Page ── */
export default function RegisterPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();

  const [loadingFields, setLoadingFields] = useState(true);
  const [allFields, setAllFields] = useState<FormField[]>([]);
  const [submitLabel, setSubmitLabel] = useState('Submit Registration');
  const [visibility, setVisibility] = useState<'Public' | 'Members Only' | 'Draft' | null>(null);
  const [approvedMembers, setApprovedMembers] = useState<ApprovedMember[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Unified value stores — keyed by fieldKey
  const [strValues, setStrValues] = useState<Record<string, string>>({});
  const [arrValues, setArrValues] = useState<Record<string, string[]>>({});
  const [phoneError, setPhoneError] = useState('');

  const setStr = useCallback((key: string, v: string) =>
    setStrValues(prev => ({ ...prev, [key]: v })), []);
  const setArr = useCallback((key: string, v: string[]) =>
    setArrValues(prev => ({ ...prev, [key]: v })), []);

  const handlePhoneChange = useCallback((v: string) => {
    setStr('phone', v);
    if (!v.trim()) { setPhoneError(''); return; }
    setPhoneError(validateIndianPhone(v) ? '' : 'Please enter a valid Indian mobile number (e.g. +91 98765 43210)');
  }, [setStr]);

  // Load form fields
  useEffect(() => {
    getFormFields({ formType: 'Member Registration' })
      .then(res => {
        setAllFields(res.fields);
        setVisibility((res.visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft');
        if (res.submitLabel) setSubmitLabel(res.submitLabel);
        if (res.fields.some(f => f.fieldType === 'Member Multi Select')) {
          getApprovedMemberNames({}).then(r => setApprovedMembers(r.members)).catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, []);

  // Pre-populate from auth + existing profile
  useEffect(() => {
    if (!user) return;
    if (user.role === 'Member' || user.role === 'Admin') {
      navigate('/profile', { replace: true });
      return;
    }
    // Pre-fill email from auth
    setStr('email', user.email);
    if (user.firstName) {
      const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
      setStr('fullName', name);
    }
    getMyProfile({}).then(profile => {
      if (!profile.hasRegistered) return;
      if (profile.status === 'Approved') { navigate('/profile', { replace: true }); return; }
      if (profile.fullName) setStr('fullName', profile.fullName);
      if (profile.phone) setStr('phone', profile.phone);
      if (profile.dateOfBirth) setStr('dateOfBirth', profile.dateOfBirth.split('T')[0]);
      if (profile.hometown) setStr('hometown', profile.hometown);
      if (profile.neighborhoodInBengaluru) setStr('neighborhoodInBengaluru', profile.neighborhoodInBengaluru);
      if (profile.profession) setStr('profession', profile.profession);
      if (profile.aboutMe) setStr('aboutMe', profile.aboutMe);
      if (profile.interests?.length) setArr('interests', profile.interests);
    }).catch(() => {});
  }, [user, navigate, setStr, setArr]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const phone = strValues['phone'] ?? '';
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (!validateIndianPhone(phone)) {
      toast.error('Please enter a valid Indian phone number (e.g. +91 98765 43210)');
      return;
    }

    // Validate required fields
    for (const field of allFields) {
      if (!field.required) continue;
      const key = field.fieldKey ?? '';
      const isMulti = field.fieldType === 'Multi Select' || field.fieldType === 'Member Multi Select';
      const isEmpty = isMulti
        ? (arrValues[key] ?? []).length === 0
        : !(strValues[key] ?? '').trim();
      if (isEmpty) {
        toast.error(`"${field.fieldLabel}" is required`);
        return;
      }
    }

    // Build customFields from non-core fields
    const customFields: Record<string, string> = {};
    for (const field of allFields) {
      if (field.isCore) continue;
      const key = field.fieldKey ?? '';
      const isMulti = field.fieldType === 'Multi Select' || field.fieldType === 'Member Multi Select';
      const val = isMulti ? (arrValues[key] ?? []).join(', ') : (strValues[key] ?? '');
      if (val) customFields[key] = val;
    }

    // For Radio Select profession stored as string value
    const professionVal = strValues['profession'] ?? '';

    const effectiveEmail = user ? user.email : (strValues['email'] ?? '').trim();

    setSubmitting(true);
    try {
      await registerMember({
        fullName: (strValues['fullName'] ?? '').trim(),
        email: effectiveEmail,
        phone: phone.trim(),
        dateOfBirth: strValues['dateOfBirth'] || undefined,
        hometown: (strValues['hometown'] ?? '').trim(),
        neighborhoodInBengaluru: (strValues['neighborhoodInBengaluru'] ?? '').trim() || undefined,
        profession: professionVal.trim() || undefined,
        aboutMe: (strValues['aboutMe'] ?? '').trim() || undefined,
        interests: (arrValues['interests'] ?? []).length > 0 ? arrValues['interests'] : undefined,
        customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
      });

      if (user) {
        const result = await verifyAndApproveMember({});
        if (result.approved) { window.location.href = '/profile'; return; }
        else if (result.missingField) { toast.error(`"${result.missingField}" is required. Please fill it in.`); }
        else { setSubmitted(true); }
      } else {
        setSubmitted(true);
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render guards ──
  if (loadingFields) return <RegisterSkeleton />;

  if (visibility === 'Draft') {
    return (
      <div className="container mx-auto px-4 py-20 max-w-lg text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-3xl">📝</div>
          <h1 className="text-2xl font-bold">Form Not Available</h1>
          <p className="text-muted-foreground">This registration form is not currently available. Please check back later.</p>
          <Button variant="outline" onClick={() => navigate('/')}>Back to Home</Button>
        </div>
      </div>
    );
  }

  if (visibility === 'Members Only' && !isLoading && !user) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-lg text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-3xl">🔐</div>
          <h1 className="text-2xl font-bold">Members Only</h1>
          <p className="text-muted-foreground">You need to be signed in to access this form.</p>
          <Button onClick={() => loginWithRedirect({ redirectUrl: window.location.href })}>Sign In to Continue</Button>
          <Button variant="outline" onClick={() => navigate('/')}>Back to Home</Button>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center">
        <div className="flex flex-col items-center gap-5 w-full">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
            {user ? <CheckCircle2 size={44} className="text-primary" /> : <Mail size={44} className="text-primary" />}
          </div>
          <h1 className="text-2xl font-bold text-center">
            {user ? 'Registration Submitted!' : 'Almost there — create your account!'}
          </h1>
          {user ? (
            <p className="text-muted-foreground text-center">
              Thank you for registering with <strong>Bongo Buddies in Bengaluru</strong>. Your application is under review and you'll be notified once approved.
            </p>
          ) : (
            <div className="w-full space-y-4">
              <p className="text-muted-foreground text-center text-sm">
                Your registration details have been saved. Now create your account using the <strong>exact same email</strong> below so your profile is linked automatically.
              </p>
              <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm flex items-center justify-between">
                <span className="text-muted-foreground">Email</span>
                <span className="font-semibold">{strValues['email']}</span>
              </div>
              <Button className="w-full" size="lg" onClick={() => loginWithRedirect({ redirectUrl: '/' })}>
                Sign Up / Sign In to Activate
              </Button>
              <p className="text-xs text-muted-foreground text-center">
                After verifying your email, your membership will be activated automatically.
              </p>
            </div>
          )}
          <Button variant="outline" className="w-full" onClick={() => navigate('/')}>Back to Home</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">Join Bongo Buddies</h1>
        <p className="text-muted-foreground text-sm">
          {user
            ? 'Complete your profile to finish setting up your membership.'
            : "Fill in your details below. You'll verify your email after submitting to activate your account."}
        </p>
        <p className="text-xs text-muted-foreground mt-1">Fields marked <span className="text-destructive">*</span> are required.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {allFields.map(field => {
          const key = field.fieldKey ?? field.id;
          return (
            <FieldRenderer
              key={field.id}
              field={field}
              strValue={strValues[key] ?? ''}
              arrValue={arrValues[key] ?? []}
              onStr={v => setStr(key, v)}
              onArr={v => setArr(key, v)}
              members={approvedMembers}
              isEmailLocked={key === 'email' && !!user}
              phoneError={key === 'phone' ? phoneError : ''}
              onPhoneChange={key === 'phone' ? handlePhoneChange : undefined}
            />
          );
        })}

        {allFields.length === 0 && (
          <p className="text-center text-muted-foreground py-8">No fields configured for this form yet.</p>
        )}

        {allFields.length > 0 && (
          <Button type="submit" className="w-full mt-2" size="lg" disabled={submitting || !!phoneError}>
            {submitting ? 'Submitting…' : submitLabel}
          </Button>
        )}
      </form>
    </div>
  );
}
