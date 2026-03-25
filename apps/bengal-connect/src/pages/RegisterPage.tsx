import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { registerMember, getFormFields, getMyProfile, verifyAndApproveMember } from 'zite-endpoints-sdk';
import type { GetFormFieldsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';

type FormField = GetFormFieldsOutputType['fields'][0];

const INTERESTS = [
  'Music', 'Dance', 'Food & Cooking', 'Sports', 'Literature',
  'Art & Culture', 'Travel', 'Volunteering',
];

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

export default function RegisterPage() {
  const { user, loginWithRedirect } = useAuth();
  const navigate = useNavigate();

  const [loadingFields, setLoadingFields] = useState(true);
  const [customFields, setCustomFields] = useState<FormField[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [email, setEmail] = useState('');   // used only when not logged in
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [hometown, setHometown] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [profession, setProfession] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  // Load custom fields immediately — no auth required
  useEffect(() => {
    getFormFields({ formType: 'Member Registration' })
      .then(res => setCustomFields(res.fields.filter(f => !f.isCore)))
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, []);

  // For logged-in users: pre-fill from auth profile + any existing Verifying record
  useEffect(() => {
    if (!user) return;

    // Already a member — nothing to do here
    if (user.role === 'Member' || user.role === 'Admin') {
      navigate('/profile', { replace: true });
      return;
    }

    // Pre-fill name from auth account first (quick, no network call)
    if (user.firstName) {
      const authName = [user.firstName, user.lastName].filter(Boolean).join(' ');
      setFullName(prev => prev || authName);
    }

    // Then load any previously saved registration data to pre-fill the rest
    getMyProfile({}).then(profile => {
      if (!profile.hasRegistered) return;
      if (profile.status === 'Approved') {
        navigate('/profile', { replace: true });
        return;
      }
      // Pre-fill all fields from a previous Verifying submission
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

  const effectiveEmail = user ? user.email : email.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveEmail) { toast.error('Email is required'); return; }
    if (!fullName.trim()) { toast.error('Full name is required'); return; }
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (!hometown.trim()) { toast.error('Hometown is required'); return; }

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
        customFields: Object.keys(customValues).length > 0 ? customValues : undefined,
      });

      if (user) {
        // Logged-in flow: immediately verify & approve
        const result = await verifyAndApproveMember({});
        if (result.approved) {
          window.location.href = '/profile';
          return;
        } else if (result.missingField) {
          toast.error(`"${result.missingField}" is required. Please fill it in.`);
        } else {
          setSubmitted(true);
        }
      } else {
        // Guest flow: registration saved — prompt them to sign in to activate
        setSubmitted(true);
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingFields) return <RegisterSkeleton />;

  // ── Success / email-verification screen ─────────────────────────────────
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

              {/* Reference card — copy these into the sign-up form */}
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

  // ── Registration form ────────────────────────────────────────────────────
  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">Join Bongo Buddies</h1>
        <p className="text-muted-foreground">
          {user
            ? 'Complete your profile to finish setting up your membership.'
            : 'Fill in your details below. You\'ll verify your email after submitting to activate your account.'}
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
                <Input id="phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dob">Date of Birth</Label>
                <Input id="dob" type="date" value={dateOfBirth} onChange={e => setDateOfBirth(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profession">Profession</Label>
                <Input id="profession" value={profession} onChange={e => setProfession(e.target.value)} placeholder="e.g. Software Engineer" />
              </div>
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
            <div className="space-y-1.5">
              <Label htmlFor="neighborhood">Neighbourhood in Bengaluru</Label>
              <Input id="neighborhood" value={neighborhood} onChange={e => setNeighborhood(e.target.value)} placeholder="e.g. Koramangala, Whitefield" />
            </div>
          </CardContent>
        </Card>

        {/* About & Interests */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">About You</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="about">About Me</Label>
              <Textarea id="about" rows={3} value={aboutMe} onChange={e => setAboutMe(e.target.value)} placeholder="Tell the community a little about yourself…" />
            </div>
            <div className="space-y-2">
              <Label>Interests</Label>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map(i => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleInterest(i)}
                    className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${interests.includes(i) ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}
                  >
                    {i}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Dynamic custom fields */}
        {customFields.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Additional Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {customFields.map(field => {
                const key = field.fieldKey ?? field.id;
                const opts = field.options ? field.options.split(',').map(o => o.trim()).filter(Boolean) : [];
                return (
                  <div key={field.id} className="space-y-1.5">
                    <Label>{field.fieldLabel}{field.required && <span className="text-destructive ml-1">*</span>}</Label>
                    {field.fieldType === 'Long Text' ? (
                      <Textarea
                        rows={3}
                        placeholder={field.placeholder ?? ''}
                        value={customValues[key] ?? ''}
                        onChange={e => setCustomValues(prev => ({ ...prev, [key]: e.target.value }))}
                        required={field.required}
                      />
                    ) : opts.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {opts.map(opt => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setCustomValues(prev => ({ ...prev, [key]: opt }))}
                            className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${customValues[key] === opt ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary hover:text-primary'}`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Input
                        placeholder={field.placeholder ?? ''}
                        value={customValues[key] ?? ''}
                        onChange={e => setCustomValues(prev => ({ ...prev, [key]: e.target.value }))}
                        required={field.required}
                      />
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit Registration'}
        </Button>
      </form>
    </div>
  );
}
