import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { getMyInfluencerStatus, submitInfluencerRequest, saveInfluencerInstagram } from 'zite-endpoints-sdk';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Instagram, CheckCircle, Clock, XCircle, AlertTriangle, Sparkles } from 'lucide-react';

const DECLARATION_TEXT = 'I hereby declare that the Instagram link I will provide is my own personal account. I understand that only valid Instagram profile links will be accepted and any misrepresentation may result in removal from the influencer directory.';

export default function InfluencerPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();

  useEffect(() => {
    if (!authLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [authLoading, user, loginWithRedirect]);

  if (authLoading || !user) return null;

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 text-white px-4 py-1.5 rounded-full text-sm font-semibold mb-3">
          <Instagram size={16} />
          Influencer Program
        </div>
        <h1 className="text-2xl font-bold text-foreground">BBB Influencer Directory</h1>
        <p className="text-muted-foreground text-sm mt-1">Get featured as a community influencer with your Instagram profile</p>
      </div>
      <InfluencerContent />
    </div>
  );
}

function InfluencerContent() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<{ hasRequest: boolean; status?: string; instagramLink?: string; adminNotes?: string; id?: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [igLink, setIgLink] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const load = () => {
    setLoading(true);
    getMyInfluencerStatus({}).then(setStatus).catch(() => toast.error('Failed to load status')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleSubmitRequest = async () => {
    setSubmitting(true);
    try {
      const res = await submitInfluencerRequest({ declaration: DECLARATION_TEXT });
      if (res.success) {
        toast.success(res.message);
        load();
      } else {
        toast.error(res.message);
      }
    } catch { toast.error('Failed to submit request'); }
    setSubmitting(false);
  };

  const handleSaveLink = async () => {
    if (!igLink.trim()) return;
    setSavingLink(true);
    try {
      await saveInfluencerInstagram({ instagramLink: igLink.trim() });
      toast.success('Instagram link saved! You are now visible in the influencer directory.');
      load();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save Instagram link');
    }
    setSavingLink(false);
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  // No request yet — show declaration form
  if (!status?.hasRequest) {
    return (
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg"><Sparkles size={18} className="text-yellow-500" /> Request Influencer Status</CardTitle>
          <CardDescription>Submit your self-declaration to be listed as a community influencer</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="bg-muted/50 border border-border rounded-lg p-4">
            <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2"><AlertTriangle size={14} className="text-amber-500" /> Self-Declaration & Acknowledgement</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">{DECLARATION_TEXT}</p>
          </div>
          <label className="flex items-start gap-3 cursor-pointer group">
            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-1 accent-primary w-4 h-4" />
            <span className="text-sm text-foreground group-hover:text-primary transition-colors">I have read and agree to the above declaration. I confirm this is my own Instagram account.</span>
          </label>
          <Button onClick={handleSubmitRequest} disabled={!agreed || submitting} className="w-full gap-2">
            {submitting ? <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" /> : <Instagram size={16} />}
            {submitting ? 'Submitting…' : 'Submit Request for Admin Approval'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Has request — show status
  const isPending = status.status === 'Pending';
  const isApproved = status.status === 'Approved';
  const isRejected = status.status === 'Rejected';
  const hasLink = !!status.instagramLink;

  return (
    <div className="space-y-5">
      {/* Status Card */}
      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 mb-4">
            {isPending && <Clock size={22} className="text-yellow-500" />}
            {isApproved && <CheckCircle size={22} className="text-green-500" />}
            {isRejected && <XCircle size={22} className="text-red-500" />}
            <div>
              <h3 className="font-semibold text-foreground">Request Status</h3>
              <Badge variant={isPending ? 'secondary' : isApproved ? 'default' : 'destructive'} className="mt-1">
                {status.status}
              </Badge>
            </div>
          </div>
          {isPending && <p className="text-sm text-muted-foreground">Your request is under review. The admin will approve or reject your influencer status.</p>}
          {isRejected && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 mt-2">
              <p className="text-sm text-destructive">Your request was rejected.</p>
              {status.adminNotes && <p className="text-xs text-muted-foreground mt-1">Admin notes: {status.adminNotes}</p>}
            </div>
          )}
          {isApproved && !hasLink && <p className="text-sm text-muted-foreground">Your request is approved! You can now submit your Instagram profile link below.</p>}
          {isApproved && hasLink && (
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 mt-2">
              <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
                <Instagram size={14} /> Your profile is live in the influencer directory!
              </p>
              <a href={status.instagramLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline mt-1 block">{status.instagramLink}</a>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Instagram link input — only if approved and no link yet */}
      {isApproved && !hasLink && (
        <Card className="border-border border-primary/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Instagram size={18} className="text-pink-500" /> Submit Instagram Profile</CardTitle>
            <CardDescription>Provide your Instagram profile URL to be listed publicly</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="https://instagram.com/yourusername"
              value={igLink}
              onChange={e => setIgLink(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Only valid Instagram profile links are accepted. This link will be publicly visible.</p>
            <Button onClick={handleSaveLink} disabled={!igLink.trim() || savingLink} className="w-full gap-2">
              {savingLink ? <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" /> : <CheckCircle size={16} />}
              {savingLink ? 'Saving…' : 'Save Instagram Link'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
