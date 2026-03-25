import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { registerMember, getFormFields, getMyProfile, verifyAndApproveMember, getApprovedMemberNames } from 'zite-endpoints-sdk';
import type { GetFormFieldsOutputType, GetApprovedMemberNamesOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];
type ApprovedMember = GetApprovedMemberNamesOutputType['members'][0];

const INTERESTS = [
  'Music', 'Dance', 'Food & Cooking', 'Sports', 'Literature',
  'Art & Culture', 'Travel', 'Volunteering',
];

// Indian phone validation: accepts +91XXXXXXXXXX, 0XXXXXXXXXX, or 10-digit starting with 6-9
const INDIAN_PHONE_REGEX = /^(\+91|0)?[6-9][0-9]{9}$/;

function validateIndianPhone(value: string): boolean {
  const cleaned = value.replace(/[\s\-().]/g, '');
  return INDIAN_PHONE_REGEX.test(cleaned);
}

// Field types that require dynamic rendering (not a plain text input)
const DYNAMIC_FIELD_TYPES = new Set([
  'Radio Select', 'Member Multi Select', 'Dropdown Select', 'Multi Select', 'Long Text', 'Date', 'Number', 'Email', 'Upload Screenshot',
]);

// Core field keys whose hardcoded rendering should be suppressed when overridden
const SUPPRESSIBLE_CORE_KEYS = new Set([
  'profession', 'neighborhoodInBengaluru', 'dateOfBirth', 'aboutMe', 'interests',
]);

function RegisterSkeleton() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl space-y-4">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-4 w-80" />
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
      <Skeleton className="h-10 rounded-xl" />
    </div>
  );
}

// Radio Select field renderer
function RadioSelectField({ field, value, onChange }: { field: FormField; value: string; onChange: (v: string) => void }) {
  const opts = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];
  if (opts.length === 0) return <p className="text-xs text-muted-foreground italic">No options configured for this field.</p>;
  return (
    <div className="flex flex-col gap-2.5">
      {opts.map(opt => (
        <label key={opt} className="flex items-center gap-3 cursor-pointer group">
          <div
            onClick={() => onChange(opt)}
            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer shrink-0 ${value === opt ? 'border-primary bg-primary' : 'border-muted-foreground/40 group-hover:border-primary'}`}
          >
            {value === opt && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
          </div>
          <span className="text-sm">{opt}</span>
        </label>
      ))}
    </div>
  );
}

// Member Multi-Select field renderer
function MemberMultiSelectField({ value, onChange, members }: { value: string[]; onChange: (v: string[]) => void; members: ApprovedMember[] }) {
  const [search, setSearch] = useState('');
  const filtered = members.filter(m => m.fullName.toLowerCase().includes(search.toLowerCase()));
  const toggle = (name: string) => {
    onChange(value.includes(name) ? value.filter(v => v !== name) : [...value, name]);
  };
  return (
    <div className="space-y-2">
      <Input placeholder="Search members..." value={search} onChange={e => setSearch(e.target.value)} className="h-8 text-sm" />
      <div className="border rounded-lg max-h-40 overflow-y-auto divide-y divide-border">
        {filtered.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-3">No members found</p>
        ) : filtered.map(m => (
          <label key={m.id} className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-muted/40 transition-colors">
            <div
              onClick={() => toggle(m.fullName)}
              className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors cursor-pointer shrink-0 ${value.includes(m.fullName) ? 'border-primary bg-primary' : 'border-muted-foreground/40'}`}
            >
              {value.includes(m.fullName) && <svg className="w-2.5 h-2.5 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
            </div>
            <span className="text-sm">{m.fullName}</span>
          </label>
        ))}
      </div>
      {value.length > 0 && (
        <p className="text-xs text-muted-foreground">{value.length} selected: {value.join(', ')}</p>
      )}
    </div>
  );
}

// Generic dynamic field renderer (used for both core overrides and custom fields)
function DynamicField({ field, value, multiValue, onValue, onMultiValue, members }: {
  field: FormField;
  value: string;
  multiValue: string[];
  onValue: (v: string) => void;
  onMultiValue: (v: string[]) => void;
  members: ApprovedMember[];
}) {
  const opts = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];

  if (field.fieldType === 'Radio Select') {
    return <RadioSelectField field={field} value={value} onChange={onValue} />;
  }
  if (field.fieldType === 'Member Multi Select') {
    return <MemberMultiSelectField value={multiValue} onChange={onMultiValue} members={members} />;
  }
  if (field.fieldType === 'Long Text') {
    return (
      <Textarea rows={3} placeholder={field.placeholder ?? ''} value={value}
        onChange={e => onValue(e.target.value)} required={field.required} />
    );
  }
  if (field.fieldType === 'Multi Select' && opts.length > 0) {
    return (
      <div className="flex flex-wrap gap-2">
        {opts.map(opt => (
          <button key={opt} type="button"
            onClick={() => onMultiValue(multiValue.includes(opt) ? multiValue.filter(x => x !== opt) : [...multiValue, opt])}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${multiValue.includes(opt) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
            {opt}
          </button>
        ))}
      </div>
    );
  }
  if (opts.length > 0) {
    // Dropdown Select — render as pills
    return (
      <div className="flex flex-wrap gap-2">
        {opts.map(opt => (
          <button key={opt} type="button"
            onClick={() => onValue(value === opt ? '' : opt)}
            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${value === opt ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
            {opt}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Input
      type={field.fieldType === 'Number' ? 'number' : field.fieldType === 'Email' ? 'email' : field.fieldType === 'Date' ? 'date' : 'text'}
      placeholder={field.placeholder ?? ''} value={value}
      onChange={e => onValue(e.target.value)} required={field.required} />
  );
}

export default function RegisterPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();

  const [loadingFields, setLoadingFields] = useState(true);
  const [allFields, setAllFields] = useState<FormField[]>([]);
  const [submitLabel, setSubmitLabel] = useState<string>('Submit Registration');
  const [visibility, setVisibility] = useState<'Public' | 'Members Only' | 'Draft' | null>(null);
  const [approvedMembers, setApprovedMembers] = useState<ApprovedMember[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [phoneError, setPhoneError] = useState('');

  // Core form state
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [hometown, setHometown] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [profession, setProfession] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  // Custom field values (single + multi)
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [customMultiValues, setCustomMultiValues] = useState<Record<string, string[]>>({});

  // Derive which core fields have been overridden with dynamic types
  // These should be rendered dynamically and NOT shown as hardcoded inputs
  const coreOverrideMap = useMemo(() => {
    const map: Record<string, FormField> = {};
    for (const f of allFields) {
      if (f.isCore && f.fieldKey && SUPPRESSIBLE_CORE_KEYS.has(f.fieldKey)) {
        const originalType = f.fieldKey === 'aboutMe' ? 'Long Text'
          : f.fieldKey === 'interests' ? 'Multi Select'
          : f.fieldKey === 'dateOfBirth' ? 'Date'
          : 'Short Text';
        if (f.fieldType !== originalType) {
          map[f.fieldKey] = f;
        }
      }
    }
    return map;
  }, [allFields]);

  // Custom (non-core) fields only
  const customFields = useMemo(() =>
    allFields.filter(f => !f.isCore),
  [allFields]);

  // Get value/setter for a core field by key (for dynamic rendering of overridden core fields)
  const getCoreValue = (key: string): string => {
    if (key === 'profession') return profession;
    if (key === 'neighborhoodInBengaluru') return neighborhood;
    if (key === 'dateOfBirth') return dateOfBirth;
    if (key === 'aboutMe') return aboutMe;
    return customValues[key] ?? '';
  };
  const getCoreMultiValue = (key: string): string[] => {
    if (key === 'interests') return interests;
    return customMultiValues[key] ?? [];
  };
  const setCoreValue = (key: string, v: string) => {
    if (key === 'profession') setProfession(v);
    else if (key === 'neighborhoodInBengaluru') setNeighborhood(v);
    else if (key === 'dateOfBirth') setDateOfBirth(v);
    else if (key === 'aboutMe') setAboutMe(v);
    else setCustomValues(prev => ({ ...prev, [key]: v }));
  };
  const setCoreMultiValue = (key: string, v: string[]) => {
    if (key === 'interests') setInterests(v);
    else setCustomMultiValues(prev => ({ ...prev, [key]: v }));
  };

  useEffect(() => {
    getFormFields({ formType: 'Member Registration' })
      .then(res => {
        setAllFields(res.fields);
        setVisibility((res.visibility ?? 'Public') as 'Public' | 'Members Only' | 'Draft');
        if (res.submitLabel) setSubmitLabel(res.submitLabel);
        const hasMemberField = res.fields.some(f => f.fieldType === 'Member Multi Select');
        if (hasMemberField) {
          getApprovedMemberNames({}).then(r => setApprovedMembers(r.members)).catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, []);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'Member' || user.role === 'Admin') {
      navigate('/profile', { replace: true });
      return;
    }
    if (user.firstName) {
      const authName = [user.firstName, user.lastName].filter(Boolean).join(' ');
      setFullName(prev => prev || authName);
    }
    getMyProfile({}).then(profile => {
      if (!profile.hasRegistered) return;
      if (profile.status === 'Approved') { navigate('/profile', { replace: true }); return; }
      if (profile.fullName) setFullName(profile.fullName);
      if (profile.phone) setPhone(profile.phone);
      if (profile.dateOfBirth) setDateOfBirth(profile.dateOfBirth.split('T')[0]);
      if (profile.hometown) setHometown(profile.hometown);
      if (profile.neighborhoodInBengaluru) setNeighborhood(profile.neighborhoodInBengaluru);
      if (profile.profession) setProfession(profile.profession);
      if (profile.aboutMe) setAboutMe(profile.aboutMe);
      if (profile.interests?.length) setInterests(profile.interests);
    }).catch(() => {});
  }, [user, navigate]);

  const toggleInterest = (i: string) =>
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    if (!value.trim()) { setPhoneError(''); return; }
    if (!validateIndianPhone(value)) {
      setPhoneError('Please enter a valid Indian mobile number (e.g. +91 98765 43210 or 9876543210)');
    } else {
      setPhoneError('');
    }
  };

  const effectiveEmail = user ? user.email : email.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveEmail) { toast.error('Email is required'); return; }
    if (!fullName.trim()) { toast.error('Full name is required'); return; }
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (!validateIndianPhone(phone)) {
      toast.error('Please enter a valid Indian phone number (e.g. +91 98765 43210)');
      return;
    }
    if (!hometown.trim()) { toast.error('Hometown is required'); return; }

    const mergedCustom: Record<string, string> = { ...customValues };
    for (const [key, vals] of Object.entries(customMultiValues)) {
      if (vals.length > 0) mergedCustom[key] = vals.join(', ');
    }

    setSubmitting(true);
    try {
      await registerMember({
        fullName: fullName.trim(),
        email: effectiveEmail,
        phone: phone.trim(),
        dateOfBirth: dateOfBirth || undefined,
        hometown: hometown.trim(),
        neighborhoodInBengaluru: neighborhood.trim() || undefined,
        profession: profession.trim() || undefined,
        aboutMe: aboutMe.trim() || undefined,
        interests: interests.length > 0 ? interests : undefined,
        customFields: Object.keys(mergedCustom).length > 0 ? mergedCustom : undefined,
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

  if (loadingFields) return <RegisterSkeleton />;

  // Draft: form is not published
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

  // Members Only: require login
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
                Your registration details have been saved. Now create your account using the details below — use these <strong>exact same values</strong> on the sign-up page so your profile is linked automatically.
              </p>
              <div className="rounded-xl border border-border bg-muted/40 divide-y divide-border text-sm">
                {(() => {
                  const parts = fullName.trim().split(/\s+/);
                  const firstName = parts[0] ?? '';
                  const lastName = parts.slice(1).join(' ');
                  return (
                    <>
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-muted-foreground">First Name</span>
                        <span className="font-semibold">{firstName}</span>
                      </div>
                      {lastName && (
                        <div className="flex items-center justify-between px-4 py-3">
                          <span className="text-muted-foreground">Last Name</span>
                          <span className="font-semibold">{lastName}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between px-4 py-3">
                        <span className="text-muted-foreground">Email</span>
                        <span className="font-semibold">{email}</span>
                      </div>
                    </>
                  );
                })()}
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
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
            <CardDescription>Fields marked with * are required.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name <span className="text-destructive">*</span></Label>
                <Input id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
                {user ? (
                  <Input id="email" value={user.email} disabled className="bg-muted/40" />
                ) : (
                  <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone Number <span className="text-destructive">*</span></Label>
                <Input
                  id="phone" type="tel" value={phone}
                  onChange={e => handlePhoneChange(e.target.value)}
                  placeholder="+91 98765 43210" required
                  className={phoneError ? 'border-destructive focus-visible:ring-destructive' : ''}
                />
                {phoneError ? (
                  <p className="text-xs text-destructive">{phoneError}</p>
                ) : phone && validateIndianPhone(phone) ? (
                  <p className="text-xs text-green-600">✓ Valid Indian number</p>
                ) : null}
              </div>

              {/* Date of Birth: hardcoded only if NOT overridden */}
              {!coreOverrideMap['dateOfBirth'] && (
                <div className="space-y-1.5">
                  <Label htmlFor="dob">Date of Birth</Label>
                  <Input id="dob" type="date" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} />
                </div>
              )}

              {/* Profession: hardcoded only if NOT overridden */}
              {!coreOverrideMap['profession'] && (
                <div className="space-y-1.5">
                  <Label htmlFor="profession">Profession</Label>
                  <Input id="profession" value={profession} onChange={e => setProfession(e.target.value)} placeholder="e.g. Software Engineer" />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Location</CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="hometown">Hometown in Bengal <span className="text-destructive">*</span></Label>
              <Input id="hometown" value={hometown} onChange={e => setHometown(e.target.value)} placeholder="e.g. Kolkata, Siliguri" required />
            </div>
            {/* Neighbourhood: hardcoded only if NOT overridden */}
            {!coreOverrideMap['neighborhoodInBengaluru'] && (
              <div className="space-y-1.5">
                <Label htmlFor="neighborhood">Neighbourhood in Bengaluru</Label>
                <Input id="neighborhood" value={neighborhood} onChange={e => setNeighborhood(e.target.value)} placeholder="e.g. Koramangala, Whitefield" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* About & Interests — only if NOT overridden */}
        {(!coreOverrideMap['aboutMe'] || !coreOverrideMap['interests']) && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">About You</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {!coreOverrideMap['aboutMe'] && (
                <div className="space-y-1.5">
                  <Label htmlFor="about">About Me</Label>
                  <Textarea id="about" rows={3} value={aboutMe} onChange={e => setAboutMe(e.target.value)} placeholder="Tell the community a little about yourself…" />
                </div>
              )}
              {!coreOverrideMap['interests'] && (
                <div className="space-y-2">
                  <Label>Interests</Label>
                  <div className="flex flex-wrap gap-2">
                    {INTERESTS.map(i => (
                      <button key={i} type="button" onClick={() => toggleInterest(i)}
                        className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${interests.includes(i) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}>
                        {i}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Dynamic section: overridden core fields + custom non-core fields */}
        {(Object.keys(coreOverrideMap).length > 0 || customFields.length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Additional Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Overridden core fields rendered dynamically (in original sort order) */}
              {allFields
                .filter(f => f.isCore && f.fieldKey && coreOverrideMap[f.fieldKey])
                .map(field => {
                  const key = field.fieldKey!;
                  return (
                    <div key={field.id} className="space-y-2">
                      <Label>
                        {field.fieldLabel}
                        {field.required && <span className="text-destructive ml-1">*</span>}
                      </Label>
                      <DynamicField
                        field={field}
                        value={getCoreValue(key)}
                        multiValue={getCoreMultiValue(key)}
                        onValue={v => setCoreValue(key, v)}
                        onMultiValue={v => setCoreMultiValue(key, v)}
                        members={approvedMembers}
                      />
                    </div>
                  );
                })}

              {/* Non-core custom fields */}
              {customFields.map(field => {
                const key = field.fieldKey ?? field.id;
                return (
                  <div key={field.id} className="space-y-2">
                    <Label>
                      {field.fieldLabel}
                      {field.required && <span className="text-destructive ml-1">*</span>}
                    </Label>
                    <DynamicField
                      field={field}
                      value={customValues[key] ?? ''}
                      multiValue={customMultiValues[key] ?? []}
                      onValue={v => setCustomValues(prev => ({ ...prev, [key]: v }))}
                      onMultiValue={v => setCustomMultiValues(prev => ({ ...prev, [key]: v }))}
                      members={approvedMembers}
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={submitting || !!phoneError}>
          {submitting ? 'Submitting…' : submitLabel}
        </Button>
      </form>
    </div>
  );
}
