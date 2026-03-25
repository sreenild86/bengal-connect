import { useState } from 'react';
import { Link } from 'react-router-dom';
import { registerMember } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { CheckCircle2, Users } from 'lucide-react';
import { toast } from 'sonner';

const INTERESTS = [
  { value: 'music', label: '🎵 Music' },
  { value: 'dance', label: '💃 Dance' },
  { value: 'food', label: '🍛 Food & Cooking' },
  { value: 'sports', label: '🏏 Sports' },
  { value: 'literature', label: '📚 Literature' },
  { value: 'art', label: '🎨 Art & Culture' },
  { value: 'travel', label: '✈️ Travel' },
  { value: 'volunteering', label: '🤝 Volunteering' },
];

export default function RegisterPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [interests, setInterests] = useState<string[]>([]);
  const [form, setForm] = useState({
    fullName: '', email: '', phone: '', dateOfBirth: '',
    hometown: '', neighborhoodInBengaluru: '', profession: '', aboutMe: '',
  });

  const toggle = (val: string) =>
    setInterests(prev => prev.includes(val) ? prev.filter(i => i !== val) : [...prev, val]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName || !form.email) {
      toast.error('Full name and email are required.');
      return;
    }
    setLoading(true);
    try {
      await registerMember({ ...form, interests });
      setSubmitted(true);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <CheckCircle2 size={64} className="text-primary mx-auto mb-4" />
          <h2 className="text-3xl font-bold mb-2">আপনাকে স্বাগতম! 🎉</h2>
          <p className="text-muted-foreground mb-2 text-lg">Thank you for registering!</p>
          <p className="text-muted-foreground mb-8">
            Your application is under review. We'll get back to you soon.
          </p>
          <Button asChild><Link to="/">Back to Home</Link></Button>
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
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Required */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name <span className="text-destructive">*</span></Label>
                <Input id="fullName" placeholder="Arjun Bandyopadhyay" value={form.fullName}
                  onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
                <Input id="email" type="email" placeholder="arjun@example.com" value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone Number</Label>
                <Input id="phone" type="tel" placeholder="+91 98765 43210" value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input id="dateOfBirth" type="date" value={form.dateOfBirth}
                  onChange={e => setForm(f => ({ ...f, dateOfBirth: e.target.value }))} />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hometown">Hometown (in Bengal)</Label>
                <Input id="hometown" placeholder="Kolkata, Dhaka, Siliguri..." value={form.hometown}
                  onChange={e => setForm(f => ({ ...f, hometown: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="neighborhood">Neighborhood in Bengaluru</Label>
                <Input id="neighborhood" placeholder="Indiranagar, Koramangala..." value={form.neighborhoodInBengaluru}
                  onChange={e => setForm(f => ({ ...f, neighborhoodInBengaluru: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profession">Profession</Label>
              <Input id="profession" placeholder="Software Engineer, Teacher, Doctor..." value={form.profession}
                onChange={e => setForm(f => ({ ...f, profession: e.target.value }))} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="aboutMe">About Me</Label>
              <Textarea id="aboutMe" rows={3} placeholder="Tell us a little about yourself..."
                value={form.aboutMe}
                onChange={e => setForm(f => ({ ...f, aboutMe: e.target.value }))} />
            </div>

            <div className="space-y-2">
              <Label>Interests</Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {INTERESTS.map(item => (
                  <label key={item.value}
                    className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer transition-colors text-sm
                      ${interests.includes(item.value) ? 'bg-primary/10 border-primary' : 'border-border hover:bg-muted/50'}`}>
                    <Checkbox
                      checked={interests.includes(item.value)}
                      onCheckedChange={() => toggle(item.value)}
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? 'Submitting...' : 'Register Now 🌿'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
