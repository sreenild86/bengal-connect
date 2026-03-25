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
import { CheckCircle2 } from 'lucide-react';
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
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();

  const [loadingFields, setLoadingFields] = useState(true);
  const [customFields, setCustomFields] = useState<FormField[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Core fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [hometown, setHometown] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [profession, setProfession] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  // Redirect unauthenticated users to login
  useEffect(() => {
    if (!authLoading && !user) {
      loginWithRedirect({ redirectUrl: window.location.href });
    }
  }, [authLoading, user, loginWithRedirect]);

  // Pre-fill email; check if already registered; load custom fields
  useEffect(() => {
    if (!user) return;

    // Check if already registered — redirect to profile
    getMyProfile({}).then(profile => {
      if (profile.hasRegistered) {
        navigate('/profile', { replace: true });
      }
    }).catch(() => {});

    // Load dynamic custom form fields
    getFormFields({ formType: 'Member Registration' })
      .then(res => {
        const extra = res.fields.filter(f => !f.isCore);
        setCustomFields(extra);
      })
      .catch(() => {})
      .finally(() => setLoadingFields(false));
  }, [user]);

  const toggleInterest = (i: string) =>
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim()) { toast.error('Full name is required'); return; }
    if (!phone.trim()) { toast.error('Phone number is required'); return; }
    if (!hometown.trim()) { toast.error('Hometown is required'); return; }

    setSubmitting(true);
    try {
      await registerMember({
        fullName: fullName.trim(),
        email: user.email,
        phone: phone.trim(),
        dateOfBirth: dateOfBirth || undefined,
        hometown: hometown.trim(),
        neighborhoodInBengaluru: neighborhood.trim() || undefined,
        profession: profession.trim() || undefined,
        aboutMe: aboutMe.trim() || undefined,
        interests: interests.length > 0 ? interests : undefined,
        customFields: Object.keys(customValues).length > 0 ? customValues : undefined,
      });

      // Immediately verify & auto-approve if all required fields are present
      const verification = await verifyAndApproveMember({});
      if (verification.approved) {
        // Reload the page so auth context picks up the new "Member" role
        window.location.href = '/profile';
        return;
      } else if (verification.needsRegistration && verification.missingField) {
        toast.error(`"${verification.missingField}" is required. Please fill it in.`);
      } else {
        setSubmitted(true);
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loadingFields) return <RegisterSkeleton />;
  if (!user) return <RegisterSkeleton />;

  if (submitted) {
    return (
      <div className="container mx-auto px-4 py-16 max-w-lg text-center">
        <div className="flex flex-col items-center gap-4">
          <CheckCircle2 size={56} className="text-primary" />
          <h1 className="text-2xl font-bold">Registration Submitted!</h1>
          <p className="text-muted-foreground">
            Thank you for registering with <strong>Bongo Buddies in Bengaluru</strong>. Your application is under review. We'll notify you once it's approved.
          </p>
          <Button variant="outline" onClick={() => navigate('/')}>Back to Home</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">Join Bongo Buddies</h1>
        <p className="text-muted-foreground">Fill in your details to register as a member of the community.</p>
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
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={user.email} disabled className="bg-muted/40" />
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
