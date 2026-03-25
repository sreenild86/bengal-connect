import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from 'zite-auth-sdk';
import { getMyProfile, saveMyProfile } from 'zite-endpoints-sdk';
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

  useEffect(() => {
    if (!authLoading && !user) {
      loginWithRedirect({ redirectUrl: window.location.href });
    }
  }, [authLoading, user, loginWithRedirect]);

  useEffect(() => {
    if (!user) return;
    getMyProfile({}).then(p => {
      // If the user never filled in the registration form, send them there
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
    }).catch(() => toast.error('Failed to load profile')).finally(() => setLoading(false));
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

  if (authLoading || (!user && !authLoading)) return null;

  return (
    <div className="container mx-auto px-4 py-10 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-1">My Profile</h1>
        <p className="text-muted-foreground">Manage your Bongo Buddies membership details</p>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Status Banner */}
          {profile && (
            <div className={`flex items-center gap-3 p-4 rounded-xl border ${profile.isProfileComplete ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              {profile.isProfileComplete
                ? <CheckCircle2 size={20} className="shrink-0" />
                : <AlertCircle size={20} className="shrink-0" />}
              <div>
                <p className="font-semibold text-sm">
                  {profile.isProfileComplete ? 'Profile Complete' : 'Profile Incomplete'}
                </p>
                <p className="text-xs opacity-80">
                  {profile.isProfileComplete
                    ? 'Your profile is up to date. Thank you!'
                    : 'Please fill in your name, phone, and hometown to complete your profile.'}
                </p>
              </div>
              {profile.status && (
                <Badge variant="outline" className="ml-auto shrink-0 text-xs">{profile.status}</Badge>
              )}
            </div>
          )}

          {/* Photo + Basic Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Profile Photo */}
              <div className="flex items-center gap-5">
                <div className="relative">
                  {photoUrl
                    ? <img src={photoUrl} alt="Profile" className="w-20 h-20 rounded-full object-cover border-2 border-border" />
                    : <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center border-2 border-border"><User size={32} className="text-muted-foreground" /></div>
                  }
                  <label htmlFor="photo-upload" className="absolute bottom-0 right-0 bg-primary text-primary-foreground rounded-full p-1 cursor-pointer hover:opacity-90 transition-opacity">
                    <Camera size={13} />
                    <input id="photo-upload" type="file" accept="image/*" className="sr-only" onChange={handlePhotoUpload} disabled={uploading} />
                  </label>
                </div>
                <div>
                  <p className="text-sm font-medium">{uploading ? 'Uploading...' : 'Profile Photo'}</p>
                  <p className="text-xs text-muted-foreground">Click the camera icon to upload</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fullName">Full Name <span className="text-destructive">*</span></Label>
                  <Input id="fullName" disabled={true} value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your full name" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Phone Number <span className="text-destructive">*</span></Label>
                  <Input disabled={true} id="phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dob">Date of Birth</Label>
                  <Input disabled={true} id="dob" type="tel" value={dateOfBirth} />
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
                <Input id="hometown" value={hometown} onChange={e => setHometown(e.target.value)} placeholder="Your hometown in West Bengal" />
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
                <Textarea id="about" rows={3} value={aboutMe} onChange={e => setAboutMe(e.target.value)} placeholder="Tell the community a little about yourself..." />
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

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </Button>
        </form>
      )}
    </div>
  );
}
