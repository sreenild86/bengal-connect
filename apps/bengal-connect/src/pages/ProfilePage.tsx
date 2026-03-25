import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getMyProfile, saveMyProfile, trackTelemetry } from 'zite-endpoints-sdk';
import type { GetMyProfileOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, AlertCircle, User, Camera } from 'lucide-react';
import { toast } from 'sonner';
import { uploadFile } from 'zite-file-upload-sdk';

const INTERESTS = [
  'Music', 'Dance', 'Food & Cooking', 'Sports', 'Literature',
  'Art & Culture', 'Travel', 'Volunteering',
];

type Profile = GetMyProfileOutputType;

function ProfileSkeleton() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-10 rounded-xl" />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [hometown, setHometown] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [profession, setProfession] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [photoUrl, setPhotoUrl] = useState('');

  // Redirect unauthenticated users to login
  useEffect(() => {
    if (!authLoading && !user) {
      loginWithRedirect({ redirectUrl: window.location.href });
    }
  }, [authLoading, user, loginWithRedirect]);

  useEffect(() => {
    trackTelemetry({ eventType: 'page_view', page: '/profile', userAgent: navigator.userAgent, referrer: document.referrer }).catch(() => {});
  }, []);

  // Load profile once auth is resolved
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getMyProfile({})
      .then(p => {
        // User authenticated but never completed registration — redirect without flicker
        // (loading stays true so skeleton stays visible during navigation)
        if (!p.hasRegistered) {
          navigate('/register', { replace: true });
          return;
        }
        setProfile(p);
        setFullName(p.fullName ?? '');
        setPhone(p.phone ?? '');
        setDateOfBirth(p.dateOfBirth ? p.dateOfBirth.split('T')[0] : '');
        setHometown(p.hometown ?? '');
        setNeighborhood(p.neighborhoodInBengaluru ?? '');
        setProfession(p.profession ?? '');
        setAboutMe(p.aboutMe ?? '');
        setInterests(p.interests ?? []);
        setPhotoUrl(p.profilePhotoUrl ?? '');
        setLoading(false); // Only set false after data is ready
      })
      .catch(() => {
        toast.error('Failed to load profile');
        setLoading(false);
      });
    // No finally() — setLoading(false) is called explicitly above to avoid
    // briefly showing an empty form while navigating away
  }, [user]);

  const toggleInterest = (i: string) =>
    setInterests(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { fileUrl } = await uploadFile({ data: file, filename: file.name });
      setPhotoUrl(fileUrl);
      toast.success('Photo uploaded!');
    } catch { toast.error('Upload failed'); }
    finally { setUploading(false); }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) { toast.error('Full name is required'); return; }
    setSaving(true);
    try {
      const res = await saveMyProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        hometown: hometown.trim() || undefined,
        neighborhoodInBengaluru: neighborhood.trim() || undefined,
        profession: profession.trim() || undefined,
        aboutMe: aboutMe.trim() || undefined,
        interests: interests.length > 0 ? interests : undefined,
        profilePhotoUrl: photoUrl || undefined,
      });
      setProfile(prev => prev ? { ...prev, isProfileComplete: res.isProfileComplete } : prev);
      toast.success('Profile saved successfully!');
    } catch { toast.error('Failed to save profile'); }
    finally { setSaving(false); }
  };

  // ── Show skeleton for ALL loading states — prevents blank-screen flicker ──
  // This covers: auth loading, profile loading, and the brief moment
  // before navigate('/register') takes effect.
  if (authLoading || loading) return <ProfileSkeleton />;

  // Should not reach here unauthenticated (loginWithRedirect fires), but guard anyway
  if (!user) return <ProfileSkeleton />;

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">My Profile</h1>
        <p className="text-muted-foreground">Manage your Bongo Buddies membership details</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Status Banner */}
        {profile && (
          <div className={`rounded-xl border ${profile.isProfileComplete ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
            <div className="flex items-center gap-3 p-4">
              {profile.isProfileComplete
                ? <CheckCircle2 size={20} className="shrink-0" />
                : <AlertCircle size={20} className="shrink-0" />}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm">
                  {profile.isProfileComplete ? 'Profile Complete 🎉' : 'Profile Incomplete'}
                </p>
                <p className="text-xs opacity-80">
                  {profile.isProfileComplete
                    ? 'Your profile is complete. Welcome to the community!'
                    : 'Add your profession, neighbourhood, and interests to complete your profile.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                {profile.customRole && (
                  <Badge className="text-xs bg-primary/10 text-primary border-primary/30 hover:bg-primary/10">
                    🏷️ {profile.customRole}
                  </Badge>
                )}
                {profile.status && (
                  <Badge variant="outline" className="text-xs">{profile.status}</Badge>
                )}
              </div>
            </div>

            {/* WhatsApp community invite — shown when profile is complete & approved */}
            {profile.isProfileComplete && profile.status === 'Approved' && (
              <div className="flex items-center gap-3 px-4 pb-4 pt-1 border-t border-green-200 mt-1">
                <a
                  href="https://chat.whatsapp.com/DnYncXCuudVCAqbPXXW83i?mode=gi_t"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 group"
                >
                  <img
                    src="https://uploads.zite.com/orgid-525266/zite-uploads/7leyc5rnts/JOX5IBX7J1KntWJJ9U9rrOIH6Z3yzlUn_WhatsApp.svg.webp"
                    alt="WhatsApp"
                    className="w-9 h-9 object-contain shrink-0"
                  />
                  <div>
                    <p className="text-sm font-semibold group-hover:underline">Join our WhatsApp Community</p>
                    <p className="text-xs opacity-70">Connect with fellow Bongo Buddies members</p>
                  </div>
                </a>
              </div>
            )}
          </div>
        )}

        {/* Photo + Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
            <CardDescription>Fields marked with * were set during registration and cannot be changed here.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Profile Photo */}
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="relative shrink-0">
                {photoUrl
                  ? <img src={photoUrl} alt="Profile" className="w-20 h-20 rounded-full object-cover border-2 border-border" />
                  : <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center border-2 border-border"><User size={32} className="text-muted-foreground" /></div>
                }
                <label htmlFor="photo-upload" className="absolute bottom-0 right-0 bg-primary text-primary-foreground rounded-full p-1 cursor-pointer hover:opacity-90 transition-opacity">
                  <Camera size={13} />
                  <input id="photo-upload" type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} disabled={uploading} />
                </label>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{uploading ? 'Uploading…' : 'Profile Photo'}</p>
                <p className="text-xs text-muted-foreground">Tap the camera icon to upload</p>
                <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name <span className="text-destructive">*</span></Label>
                <Input id="fullName" disabled value={fullName} placeholder="Your full name" className="bg-muted/40" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone Number <span className="text-destructive">*</span></Label>
                <Input id="phone" type="tel" disabled value={phone} placeholder="+91 98765 43210" className="bg-muted/40" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dob">Date of Birth</Label>
                <Input id="dob" disabled value={dateOfBirth} className="bg-muted/40" />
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
            <CardDescription>Help us connect you with your neighbours</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="hometown">Hometown <span className="text-destructive">*</span></Label>
              <Input id="hometown" disabled value={hometown} placeholder="Your hometown in West Bengal" className="bg-muted/40" />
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
            <CardDescription>Tell the community more about yourself — these can be updated anytime.</CardDescription>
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

        <Button type="submit" className="w-full" size="lg" disabled={saving}>
          {saving ? 'Saving…' : 'Save Profile'}
        </Button>
      </form>
    </div>
  );
}
