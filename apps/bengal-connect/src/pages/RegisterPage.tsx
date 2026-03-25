import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import {
  registerMember, getFormFields, getMyProfile,
  verifyAndApproveMember, getApprovedMemberNames, trackTelemetry,
} from 'zite-endpoints-sdk';
import type { GetFormFieldsOutputType, GetApprovedMemberNamesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Mail, AlertCircle, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];
type ApprovedMember = GetApprovedMemberNamesOutputType['members'][0];

const INDIAN_PHONE_REGEX = /^(\+91|0)?[6-9][0-9]{9}$/;
function validateIndianPhone(v: string) {
  return INDIAN_PHONE_REGEX.test(v.replace(/[\s\-().]/g, ''));
}

/** Returns the age in full years from a date string, or null if the date is invalid/missing. */
function calculateAge(dob: string): number | null {
  if (!dob) return null;
  const today = new Date();
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return null;
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
  return age;
}

// ── Shared section definitions (mirrors ProfilePage exactly) ──────────────────
export const PERSONAL_KEYS = ['fullName', 'email', 'phone', 'dateOfBirth'];
export const ABOUT_KEYS    = ['aboutMe', 'profession', 'interests'];
// Wider set for the About You section — includes conditional custom fields alongside core about fields
export const ABOUT_SECTION_KEYS = ['aboutMe', 'profession', 'typeYourProfession', 'interests'];
export const LOCATION_KEYS = ['hometown', 'neighborhoodInBengaluru'];
// Wider set for the Location section — includes conditional custom fields that live alongside core location fields
export const LOCATION_SECTION_KEYS = ['areYouBengali', 'hometown', 'currentlyStayingInBengaluru', 'neighborhoodInBengaluru'];
export const ALL_KNOWN_KEYS = [...PERSONAL_KEYS, ...ABOUT_KEYS, ...LOCATION_KEYS];

/* ─── Condition evaluation ─── */
interface FieldCondition {
  fieldKey: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'is_filled' | 'is_empty';
  value: string;
}

function evaluateCondition(
  condition: FieldCondition | null,
  strValues: Record<string, string>,
  arrValues: Record<string, string[]>,
): boolean {
  if (!condition) return true;
  const watchedStr = strValues[condition.fieldKey] ?? '';
  const watchedArr = arrValues[condition.fieldKey] ?? [];
  const watchedVal = watchedArr.length > 0 ? watchedArr.join(', ') : watchedStr;
  switch (condition.operator) {
    case 'equals':     return watchedVal === condition.value;
    case 'not_equals': return watchedVal !== condition.value;
    case 'contains':   return watchedVal.toLowerCase().includes(condition.value.toLowerCase());
    case 'is_filled':  return watchedVal.trim().length > 0;
    case 'is_empty':   return watchedVal.trim().length === 0;
    default:           return true;
  }
}

function parseCondition(raw?: string | null): FieldCondition | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as FieldCondition; } catch { return null; }
}

function isFieldVisible(field: FormField, strValues: Record<string, string>, arrValues: Record<string, string[]>): boolean {
  return evaluateCondition(parseCondition((field as any).condition), strValues, arrValues);
}

/* ─── Field renderers ─── */

function RadioField({ field, value, onChange }: { field: FormField; value: string; onChange: (v: string) => void }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  return (
    <div className="flex flex-col gap-2.5">
      {opts.map(opt => (
        <label key={opt} className="flex items-center gap-3 cursor-pointer group">
          <div onClick={() => onChange(opt)}
            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer
              ${value === opt ? 'border-primary bg-primary' : 'border-muted-foreground/40 group-hover:border-primary'}`}>
            {value === opt && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
          </div>
          <span className="text-sm">{opt}</span>
        </label>
      ))}
    </div>
  );
}

function PillsField({ field, value, onChange }: { field: FormField; value: string[]; onChange: (v: string[]) => void }) {
  const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
  const toggle = (opt: string) =>
    onChange(value.includes(opt) ? value.filter(x => x !== opt) : [...value, opt]);
  return (
    <div className="flex flex-wrap gap-2">
      {opts.map(opt => (
        <button key={opt} type="button" onClick={() => toggle(opt)}
          className={`px-3 py-1.5 rounded-full text-sm border transition-colors
            ${value.includes(opt) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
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
        {!filtered.length
          ? <p className="text-xs text-muted-foreground text-center py-3">No members found</p>
          : filtered.map(m => (
            <label key={m.id} className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-muted/40 transition-colors">
              <div onClick={() => toggle(m.fullName)}
                className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors
                  ${value.includes(m.fullName) ? 'border-primary bg-primary' : 'border-muted-foreground/40'}`}>
                {value.includes(m.fullName) && (
                  <svg className="w-2.5 h-2.5 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <span className="text-sm">{m.fullName}</span>
            </label>
          ))}
      </div>
      {value.length > 0 && <p className="text-xs text-muted-foreground">{value.length} selected: {value.join(', ')}</p>}
    </div>
  );
}

/* ─── Unified field renderer ─── */
function FieldRenderer({
  field, strValue, arrValue, onStr, onArr, members, isEmailLocked, phoneError, onPhoneChange,
}: {
  field: FormField; strValue: string; arrValue: string[];
  onStr: (v: string) => void; onArr: (v: string[]) => void;
  members: ApprovedMember[]; isEmailLocked: boolean;
  phoneError: string; onPhoneChange?: (v: string) => void;
}) {
  const isPhone = field.fieldKey === 'phone';
  const isEmail = field.fieldKey === 'email';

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
    input = <PillsField field={field} value={arrValue} onChange={onArr} />;
  } else if (field.fieldType === 'Dropdown Select') {
    const opts = (field.options ?? '').split(',').map(o => o.trim()).filter(Boolean);
    input = (
      <div className="flex flex-wrap gap-2">
        {opts.map(opt => (
          <button key={opt} type="button" onClick={() => onStr(strValue === opt ? '' : opt)}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors
              ${strValue === opt ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
            {opt}
          </button>
        ))}
      </div>
    );
  } else if (field.fieldType === 'Member Multi Select') {
    input = <MemberPickerField value={arrValue} onChange={onArr} members={members} />;
  } else if (field.fieldType === 'Long Text') {
    input = (
      <Textarea rows={3} placeholder={field.placeholder ?? ''} value={strValue}
        onChange={e => onStr(e.target.value)} required={field.required} />
    );
  } else if (isEmail && isEmailLocked) {
    input = <Input type="email" value={strValue} disabled className="bg-muted/40" />;
  } else if (isPhone) {
    input = (
      <>
        <Input type="tel" placeholder="+91 98765 43210" value={strValue}
          onChange={e => onPhoneChange?.(e.target.value)} required={field.required}
          className={phoneError ? 'border-destructive focus-visible:ring-destructive' : ''} />
        {phoneError
          ? <p className="text-xs text-destructive mt-1">{phoneError}</p>
          : strValue && validateIndianPhone(strValue)
            ? <p className="text-xs text-green-600 mt-1">✓ Valid Indian number</p>
            : null}
        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 flex items-start gap-2">
          <span className="text-amber-500 shrink-0 mt-0.5">⚠️</span>
          <p className="text-xs text-amber-800 leading-relaxed">
            Please <strong>MAKE SURE</strong> that you are going to use this phone number only to join our{' '}
            <strong>WHATSAPP COMMUNITY</strong>, else your request will be <strong>rejected</strong> if you send a
            request from any other number in WhatsApp.
          </p>
        </div>
      </>
    );
  } else {
    const inputType = field.fieldType === 'Email' ? 'email'
      : field.fieldType === 'Phone' ? 'tel'
      : field.fieldType === 'Date' ? 'date'
      : field.fieldType === 'Number' ? 'number'
      : 'text';
    input = (
      <Input type={inputType} placeholder={field.placeholder ?? ''} value={strValue}
        onChange={e => onStr(e.target.value)} required={field.required} />
    );
  }

  return (
    <div className="space-y-2">
      {label}
      {input}
    </div>
  );
}

/* ─── Section card ─── */
function SectionCard({ title, description, fields, strValues, arrValues, onStr, onArr, members, isEmailLocked, phoneError, onPhoneChange }: {
  title: string; description?: string;
  fields: FormField[]; strValues: Record<string, string>; arrValues: Record<string, string[]>;
  onStr: (key: string, v: string) => void; onArr: (key: string, v: string[]) => void;
  members: ApprovedMember[]; isEmailLocked: boolean;
  phoneError: string; onPhoneChange: (v: string) => void;
}) {
  const visibleFields = fields.filter(f => isFieldVisible(f, strValues, arrValues));
  if (!visibleFields.length) return null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-5">
        {visibleFields.map(field => {
          const key = field.fieldKey ?? field.id;
          const isConditional = !!(field as any).condition;
          return (
            <div key={field.id}
              className={isConditional ? 'pl-4 border-l-2 border-primary/30 bg-muted/20 rounded-r-lg py-3 pr-3 -ml-1' : ''}>
              <FieldRenderer
                field={field}
                strValue={strValues[key] ?? ''}
                arrValue={arrValues[key] ?? []}
                onStr={v => onStr(key, v)}
                onArr={v => onArr(key, v)}
                members={members}
                isEmailLocked={isEmailLocked}
                phoneError={key === 'phone' ? phoneError : ''}
                onPhoneChange={key === 'phone' ? onPhoneChange : undefined}
              />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function RegisterSkeleton() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl space-y-4">
      <Skeleton className="h-8 w-52" /><Skeleton className="h-4 w-80" />
      <Skeleton className="h-52 rounded-xl" /><Skeleton className="h-48 rounded-xl" />
      <Skeleton className="h-36 rounded-xl" /><Skeleton className="h-10 rounded-xl" />
    </div>
  );
}

/* ─── Main page ─── */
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
  const [guidelinesAccepted, setGuidelinesAccepted] = useState(false);

  const [strValues, setStrValues] = useState<Record<string, string>>({});
  const [arrValues, setArrValues] = useState<Record<string, string[]>>({});
  const [phoneError, setPhoneError] = useState('');

  const setStr = useCallback((key: string, v: string) => setStrValues(p => ({ ...p, [key]: v })), []);
  const setArr = useCallback((key: string, v: string[]) => setArrValues(p => ({ ...p, [key]: v })), []);

  const handlePhoneChange = useCallback((v: string) => {
    setStr('phone', v);
    setPhoneError(v.trim() && !validateIndianPhone(v) ? 'Please enter a valid Indian mobile number (e.g. +91 98765 43210)' : '');
  }, [setStr]);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/register', userAgent: navigator.userAgent, referrer: document.referrer }).catch(() => {});
  }, []);

  useEffect(() => {
    getFormFields({ formType: 'Member Registration' })
      .then(res => {
        setAllFields(res.fields);
        setVisibility((res.visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft');
        if (res.submitLabel) setSubmitLabel(res.submitLabel);
        if (res.fields.some(f => f.fieldType === 'Member Multi Select'))
          getApprovedMemberNames({}).then(r => setApprovedMembers(r.members)).catch(() => {});
      })
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'Member' || user.role === 'Admin' || user.role === 'Super Admin') { navigate('/profile', { replace: true }); return; }
    setStr('email', user.email);
    if (user.firstName) setStr('fullName', [user.firstName, user.lastName].filter(Boolean).join(' '));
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

  // ── Age validation ──────────────────────────────────────────────────────────
  const userAge = calculateAge(strValues['dateOfBirth'] ?? '');
  const isUnderage = userAge !== null && userAge < 18;

  // Partition fields into the 4 shared sections (by sortOrder within each group)
  const sorted = [...allFields].sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
  const personalFields = sorted.filter(f => f.fieldKey && PERSONAL_KEYS.includes(f.fieldKey));
  const aboutFields    = sorted.filter(f => f.fieldKey && ABOUT_SECTION_KEYS.includes(f.fieldKey));
  const locationFields = sorted.filter(f => f.fieldKey && LOCATION_SECTION_KEYS.includes(f.fieldKey));
  const extraFields    = sorted.filter(f => !f.fieldKey || (!ALL_KNOWN_KEYS.includes(f.fieldKey) && !LOCATION_SECTION_KEYS.includes(f.fieldKey) && !ABOUT_SECTION_KEYS.includes(f.fieldKey)));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = strValues['phone'] ?? '';
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (!validateIndianPhone(phone)) { toast.error('Please enter a valid Indian phone number'); return; }
    if (isUnderage) { toast.error('You must be at least 18 years old to register'); return; }
    if (!guidelinesAccepted) { toast.error('Please accept the BBB Community Guidelines to continue'); return; }

    // ── Community membership validation ──────────────────────────────────
    if (!strValues['inBbbWhatsApp']) {
      toast.error('Please indicate whether you are already in the BBB WhatsApp community');
      return;
    }
    if (strValues['inBbbWhatsApp'] === 'No' && strValues['joinedAs'] !== 'Bongo Buddies Member 2.0') {
      toast.error('Please select "Bongo Buddies Member 2.0" to complete your registration');
      return;
    }

    for (const field of allFields) {
      if (!field.required) continue;
      if (!isFieldVisible(field, strValues, arrValues)) continue;
      const key = field.fieldKey ?? '';
      const isMulti = field.fieldType === 'Multi Select' || field.fieldType === 'Member Multi Select';
      if (isMulti ? !(arrValues[key] ?? []).length : !(strValues[key] ?? '').trim()) {
        toast.error(`"${field.fieldLabel}" is required`); return;
      }
    }

    const customFields: Record<string, string> = {};
    for (const field of allFields) {
      if (field.isCore) continue;
      if (!isFieldVisible(field, strValues, arrValues)) continue;
      const key = field.fieldKey ?? '';
      const isMulti = field.fieldType === 'Multi Select' || field.fieldType === 'Member Multi Select';
      const val = isMulti ? (arrValues[key] ?? []).join(', ') : (strValues[key] ?? '');
      if (val) customFields[key] = val;
    }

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
        profession: (strValues['profession'] ?? '').trim() || undefined,
        aboutMe: (strValues['aboutMe'] ?? '').trim() || undefined,
        interests: (arrValues['interests'] ?? []).length > 0 ? arrValues['interests'] : undefined,
        customFields: Object.keys(customFields).length > 0 ? customFields : undefined,
        inBbbWhatsApp: (strValues['inBbbWhatsApp'] as 'Yes' | 'No') || undefined,
        joinedAs: strValues['joinedAs'] || undefined,
      });
      if (user) {
        const result = await verifyAndApproveMember({});
        if (result.approved) { window.location.href = '/profile'; return; }
        else if (result.missingField) toast.error(`"${result.missingField}" is required. Please fill it in.`);
        else setSubmitted(true);
      } else {
        setSubmitted(true);
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingFields) return <RegisterSkeleton />;

  if (visibility === 'Draft') return (
    <div className="container mx-auto px-4 py-20 max-w-lg text-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center text-3xl">📝</div>
        <h1 className="text-2xl font-bold">Form Not Available</h1>
        <p className="text-muted-foreground">This registration form is not currently available. Please check back later.</p>
        <Button variant="outline" onClick={() => navigate('/')}>Back to Home</Button>
      </div>
    </div>
  );

  if (visibility === 'Members Only' && !isLoading && !user) return (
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

  if (submitted) return (
    <div className="container mx-auto px-4 py-16 max-w-lg text-center">
      <div className="flex flex-col items-center gap-5 w-full">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
          {user ? <CheckCircle2 size={44} className="text-primary" /> : <Mail size={44} className="text-primary" />}
        </div>
        <h1 className="text-2xl font-bold">{user ? 'Registration Submitted!' : 'Almost there — create your account!'}</h1>
        {user ? (
          <div className="w-full space-y-4">
            <p className="text-muted-foreground text-center">
              Thank you for registering with <strong>Bongo Buddies in Bengaluru</strong>. Your application is under review — you'll be notified once approved.
            </p>
            <p className="text-xs text-muted-foreground text-center">You can close this tab while you wait. Once approved you'll have full access to the community.</p>
          </div>
        ) : (
          <div className="w-full space-y-4">
            <p className="text-muted-foreground text-center text-sm">
              Your registration details have been saved. Now create your account using the <strong>exact same email</strong> so your profile is linked automatically.
            </p>
            <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
              {strValues['fullName'] && (() => {
                const parts = strValues['fullName'].trim().split(/\s+/);
                const firstName = parts[0] ?? '';
                const lastName = parts.slice(1).join(' ');
                return (
                  <>
                    <div className="px-4 py-3 text-sm flex items-center justify-between">
                      <span className="text-muted-foreground">First Name</span>
                      <span className="font-semibold">{firstName}</span>
                    </div>
                    {lastName && (
                      <div className="px-4 py-3 text-sm flex items-center justify-between">
                        <span className="text-muted-foreground">Last Name</span>
                        <span className="font-semibold">{lastName}</span>
                      </div>
                    )}
                  </>
                );
              })()}
              <div className="px-4 py-3 text-sm flex items-center justify-between">
                <span className="text-muted-foreground">Email</span>
                <span className="font-semibold">{strValues['email']}</span>
              </div>
            </div>
            <Button className="w-full" size="lg" onClick={() => loginWithRedirect({ redirectUrl: '/profile' })}>Sign Up / Sign In to Activate</Button>
            <p className="text-xs text-muted-foreground text-center">After verifying your email, your membership will be activated automatically.</p>
          </div>
        )}
        {!user && (
          <Button variant="outline" className="w-full" onClick={() => navigate('/')}>Back to Home</Button>
        )}
      </div>
    </div>
  );

  const sectionProps = {
    strValues, arrValues, onStr: setStr, onArr: setArr,
    members: approvedMembers, isEmailLocked: !!user,
    phoneError, onPhoneChange: handlePhoneChange,
  };

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">Join Bongo Buddies</h1>
        <p className="text-muted-foreground">
          {user
            ? 'Complete your profile to finish setting up your membership.'
            : "Fill in your details below. You'll verify your email after submitting to activate your account."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <SectionCard
          title="Personal Details"
          description="Fields marked with * are required."
          fields={personalFields}
          {...sectionProps}
        />

        {/* ── Age restriction alert ── */}
        {isUnderage && (
          <div className="rounded-xl border-2 border-destructive bg-destructive/10 overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 bg-destructive text-destructive-foreground">
              <ShieldAlert size={20} className="shrink-0" />
              <p className="font-bold text-sm tracking-wide uppercase">Age Restriction</p>
            </div>
            <div className="px-5 py-4 flex items-start gap-3">
              <AlertCircle size={20} className="text-destructive shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-destructive">
                  You must be at least 18 years old to join Bongo Buddies in Bengaluru.
                </p>
                <p className="text-sm text-destructive/80">
                  Based on your date of birth, you are currently{' '}
                  <strong>{userAge} year{userAge === 1 ? '' : 's'} old</strong>.
                  Please come back when you turn 18!
                </p>
              </div>
            </div>
          </div>
        )}

        <SectionCard
          title="About You"
          description="Tell the community about yourself and what you do."
          fields={aboutFields}
          {...sectionProps}
        />
        <SectionCard
          title="Location"
          description="Where are you from and where do you live now?"
          fields={locationFields}
          {...sectionProps}
        />
        {extraFields.length > 0 && (
          <SectionCard
            title="Additional Information"
            fields={extraFields}
            {...sectionProps}
          />
        )}

        {/* ── Community Membership ── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="text-lg">💬</span> Community Membership
            </CardTitle>
            <CardDescription>Help us understand your connection to the BBB community.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Field 1: Are you already in BBB WhatsApp? */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                Are you already in the BBB WhatsApp community?
                <span className="text-destructive ml-1">*</span>
              </Label>
              <div className="flex gap-3 flex-wrap">
                {['Yes', 'No'].map(opt => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setStr('inBbbWhatsApp', opt);
                      if (opt === 'Yes') setStr('joinedAs', 'Bongo Buddies Member 1.0');
                      if (opt === 'No') setStr('joinedAs', '');
                    }}
                    className={`px-5 py-2 rounded-full text-sm font-medium border transition-colors
                      ${strValues['inBbbWhatsApp'] === opt
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Field 2 (conditional): Joined As — visible only when "No" */}
            {strValues['inBbbWhatsApp'] === 'No' && (
              <div className="pl-4 border-l-2 border-primary/30 bg-muted/20 rounded-r-lg py-3 pr-3 -ml-1 space-y-2.5">
                <Label className="text-sm font-medium">
                  Joined As
                  <span className="text-destructive ml-1">*</span>
                </Label>
                <p className="text-xs text-muted-foreground">
                  Select your membership generation. Only the current tier is open for new registrations.
                </p>
                <div className="flex flex-col gap-2">
                  {[
                    { value: 'Bongo Buddies Member 1.0', disabled: true, note: 'Legacy — closed' },
                    { value: 'Bongo Buddies Member 2.0', disabled: false, note: 'Current — select this' },
                  ].map(({ value, disabled, note }) => (
                    <button
                      key={value}
                      type="button"
                      disabled={disabled}
                      onClick={() => !disabled && setStr('joinedAs', value)}
                      className={`px-4 py-2.5 rounded-lg text-sm border text-left flex items-center justify-between transition-colors
                        ${strValues['joinedAs'] === value
                          ? 'bg-primary text-primary-foreground border-primary'
                          : disabled
                            ? 'border-border/40 text-muted-foreground/40 cursor-not-allowed bg-muted/20'
                            : 'border-border text-foreground hover:border-primary cursor-pointer'}`}
                    >
                      <span>{value}</span>
                      <span className={`text-xs ml-2 ${strValues['joinedAs'] === value ? 'text-primary-foreground/70' : disabled ? 'text-muted-foreground/40' : 'text-muted-foreground'}`}>
                        {note}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Auto-set confirmation when "Yes" — with caution warning */}
            {strValues['inBbbWhatsApp'] === 'Yes' && (
              <div className="pl-4 border-l-2 border-amber-400/60 bg-amber-50/70 rounded-r-lg py-3 pr-3 -ml-1 space-y-2">
                <p className="text-sm font-semibold text-amber-800">
                  ⚠️ Are you sure you're already in our WhatsApp community?
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  If you are <strong>not</strong> already part of the BBB WhatsApp community, do <strong>not</strong> select "Yes" — otherwise you will be registered as <strong>Bongo Buddies Member 1.0</strong> and <strong>won't be able to join</strong> the WhatsApp group later. Select <strong>"No"</strong> if you are new to the community.
                </p>
                <p className="text-xs text-amber-700 border-t border-amber-200 pt-2">
                  ✓ If you truly are already a member, your account will be recorded as <strong>Bongo Buddies Member 1.0</strong>.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* BBB Community Guidelines Agreement */}
        <Card className="border-primary/30 overflow-hidden">
          <CardHeader className="pb-3 bg-primary/5 border-b border-primary/20">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-base">📋</span>
              BBB Community Rules & Guidelines
            </CardTitle>
            <CardDescription>Please read and accept our community rules before registering.</CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className="rounded-lg border border-border bg-background max-h-52 overflow-y-auto px-4 py-3 space-y-2.5 scrollbar-thin">
              {[
                "Go through the guidelines that are mentioned in the main groups and any other sub-groups before joining.",
                "Admin decisions are final and made for the well-being of the group.",
                "Please raise any complaints/suggestions/feedabck in respective complaint submission link and inform Admin instead of making any conflicts with anyone in the community",
                "Respect everyone — no bullying, hate speech, or personal attacks.",
                "No spam, random links, or self-promotion without Admin permission.",
                "Personal DMs are NOT allowed WITHOUT MUTUAL CONSENT IN THE GROUP. If someone keeps messaging you after you’ve said no, please inform the Admin with proof. The Admin will hear both sides fairly (gender equality applies) and take necessary action, including removal if required.",
                "No topic of discussion on ALCOHOL, no stickers or Emoji related to alcohol in main groups and sub-groups where all rules are mentioned.",
                "No topic of discussion on any political party AND DO NOT SHARE ANY STICKERS OR PICS RELATED WITH ANY POLITICAL LEADER.",
                "No business promotions or advertisements without Admin approval.",
                "Keep content appropriate and follow WhatsApp community guidelines.",
                "Stay on topic — avoid unnecessary off-topic flooding.",
                "Do not share anyone's personal information without their consent.",
                "No screenshots or forwarding group chats outside without permission.",
                "Please avoid unnecessary drama or conflicts in the group.",
                "Do not share fake news, rumors, or misleading information.",
                "Respect different opinions, cultures, and perspectives.",
                "English / Bangla only in the main group chat.",
                "Most importantly, have fun — but always respect boundaries.",
                "🚫 Any attempt to divide the community will not be tolerated.",
                "• Encouraging members to leave the community or its official groups.",
                "• Recruiting members into personal, private, or competing groups.",
                "• Creating factions, spreading rumours, or provoking conflicts within the community.",
                "• Using this platform to collect members for external groups or personal interests.",
                "Any member found engaging in such activities may be removed immediately and permanently banned from all community platforms without prior notice."
              ].map((rule, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                  <p className="text-xs text-foreground/80 leading-relaxed">{rule}</p>
                </div>
              ))}
            </div>
            <label className="flex items-start gap-3 cursor-pointer group p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
              <div
                onClick={() => setGuidelinesAccepted(v => !v)}
                className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors cursor-pointer
                  ${guidelinesAccepted ? 'border-primary bg-primary' : 'border-muted-foreground/40 group-hover:border-primary'}`}
              >
                {guidelinesAccepted && (
                  <svg className="w-3 h-3 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <span className="text-sm leading-snug">
                I have read and agree to the <strong>BBB Community Rules & Guidelines</strong>
                <span className="text-destructive ml-1">*</span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Button type="submit" className="w-full" size="lg" disabled={submitting || !!phoneError || isUnderage || !guidelinesAccepted}>
          {submitting ? 'Submitting…' : submitLabel}
        </Button>
      </form>
    </div>
  );
}
