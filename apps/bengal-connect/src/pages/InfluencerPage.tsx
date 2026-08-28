import { useEffect, useState } from 'react';
import { useAuth } from '@project/components/lib/legacyAuth';
import { getMyInfluencerStatus, submitInfluencerRequest, saveInfluencerInstagram } from 'zitejs/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@project/components/ui/card';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Skeleton } from '@project/components/ui/skeleton';
import { Badge } from '@project/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import { toast } from 'sonner';
import { Instagram, CheckCircle, Clock, XCircle, AlertTriangle, Sparkles, Pencil, Youtube, Linkedin, Globe, Lock } from 'lucide-react';

const DECLARATION_TEXT = 'I hereby declare that the links I provide (Instagram / YouTube / LinkedIn) are my own personal accounts. I understand that only valid profile/channel links will be accepted and any misrepresentation may result in removal from the directory.';

export default function InfluencerPage() {
  const { user, isLoading: authLoading, loginWithRedirect } = useAuth();

  useEffect(() => {
    if (!authLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [authLoading, user, loginWithRedirect]);

  if (authLoading || !user) return null;

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary via-accent to-secondary text-primary-foreground px-4 py-1.5 rounded-full text-sm font-semibold mb-3">
          <Sparkles size={16} />
          Social Profiles
        </div>
        <h1 className="text-2xl font-bold text-foreground">My Social Profiles</h1>
        <p className="text-muted-foreground text-sm mt-1">Get featured in the community directory with your social profiles</p>
      </div>
      <ProfileContent />
    </div>
  );
}

type Status = {
  hasRequest: boolean;
  status?: string;
  instagramLink?: string;
  youtubeLink?: string;
  linkedinLink?: string;
  linkedinVisibility?: string;
  adminNotes?: string;
  id?: string;
};

let _myStatusCache: { data: Status; ts: number } | null = null;
const MY_CACHE_TTL = 3 * 60 * 1000; // 3 minutes

function ProfileContent() {
  const [loading, setLoading] = useState(!_myStatusCache || Date.now() - _myStatusCache.ts > MY_CACHE_TTL);
  const [data, setData] = useState<Status | null>(_myStatusCache?.data ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [igLink, setIgLink] = useState(_myStatusCache?.data?.instagramLink ?? '');
  const [ytLink, setYtLink] = useState(_myStatusCache?.data?.youtubeLink ?? '');
  const [liLink, setLiLink] = useState(_myStatusCache?.data?.linkedinLink ?? '');
  const [liVisibility, setLiVisibility] = useState<'Members Only' | 'Public'>((_myStatusCache?.data?.linkedinVisibility as 'Members Only' | 'Public') ?? 'Members Only');
  const [editing, setEditing] = useState(false);

  const load = (force = false) => {
    if (!force && _myStatusCache && Date.now() - _myStatusCache.ts <= MY_CACHE_TTL) {
      const d = _myStatusCache.data;
      setData(d);
      setIgLink(d.instagramLink ?? '');
      setYtLink(d.youtubeLink ?? '');
      setLiLink(d.linkedinLink ?? '');
      setLiVisibility((d.linkedinVisibility as 'Members Only' | 'Public') ?? 'Members Only');
      setLoading(false);
      return;
    }
    setLoading(true);
    getMyInfluencerStatus({}).then(d => {
      _myStatusCache = { data: d, ts: Date.now() };
      setData(d);
      setIgLink(d.instagramLink ?? '');
      setYtLink(d.youtubeLink ?? '');
      setLiLink(d.linkedinLink ?? '');
      setLiVisibility((d.linkedinVisibility as 'Members Only' | 'Public') ?? 'Members Only');
    }).catch(() => toast.error('Failed to load status')).finally(() => setLoading(false));
  };
  useEffect(() => load(), []);

  const handleSubmitNew = async () => {
    if (!igLink.trim() && !ytLink.trim() && !liLink.trim()) { toast.error('Please provide at least one link.'); return; }
    setSubmitting(true);
    try {
      const res = await submitInfluencerRequest({
        declaration: DECLARATION_TEXT,
        instagramLink: igLink.trim() || undefined,
        youtubeLink: ytLink.trim() || undefined,
        linkedinLink: liLink.trim() || undefined,
        linkedinVisibility: liLink.trim() ? liVisibility : undefined,
      });
      if (res.success) { toast.success(res.message); load(true); }
      else toast.error(res.message);
    } catch { toast.error('Failed to submit request'); }
    setSubmitting(false);
  };

  const handleEditLinks = async () => {
    if (!igLink.trim() && !ytLink.trim() && !liLink.trim()) { toast.error('Please provide at least one link.'); return; }
    setSubmitting(true);
    try {
      const res = await saveInfluencerInstagram({
        instagramLink: igLink.trim() || undefined,
        youtubeLink: ytLink.trim() || undefined,
        linkedinLink: liLink.trim() || undefined,
        linkedinVisibility: liLink.trim() ? liVisibility : undefined,
      });
      toast.success(res.message);
      setEditing(false);
      load(true);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update links');
    }
    setSubmitting(false);
  };

  if (loading) return <Skeleton className="h-64 rounded-xl" />;

  // ── No request yet — initial submission form ──
  if (!data?.hasRequest) {
    return (
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg"><Sparkles size={18} className="text-accent-foreground" /> Request Social Profile Listing</CardTitle>
          <CardDescription>Submit your declaration along with your profile links for admin approval</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <DeclarationBox />
          <LinkInputs igLink={igLink} ytLink={ytLink} liLink={liLink} liVisibility={liVisibility}
            setIgLink={setIgLink} setYtLink={setYtLink} setLiLink={setLiLink} setLiVisibility={setLiVisibility} />
          <AgreementCheckbox agreed={agreed} setAgreed={setAgreed} />
          <Button onClick={handleSubmitNew} disabled={!agreed || submitting || (!igLink.trim() && !ytLink.trim() && !liLink.trim())} className="w-full gap-2">
            {submitting ? <Spinner /> : <Sparkles size={16} />}
            {submitting ? 'Submitting…' : 'Submit Request with Links'}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // ── Has request — show status + links ──
  const isPending = data.status === 'Pending';
  const isApproved = data.status === 'Approved';
  const isRejected = data.status === 'Rejected';

  return (
    <div className="space-y-5">
      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="flex items-center gap-3 mb-4">
            {isPending && <Clock size={22} className="text-yellow-500" />}
            {isApproved && <CheckCircle size={22} className="text-green-500" />}
            {isRejected && <XCircle size={22} className="text-red-500" />}
            <div>
              <h3 className="font-semibold text-foreground">Request Status</h3>
              <Badge variant={isPending ? 'secondary' : isApproved ? 'default' : 'destructive'} className="mt-1">
                {data.status}
              </Badge>
            </div>
          </div>

          {isPending && (
            <p className="text-sm text-muted-foreground">Your request is under review. The admin will approve or reject your social profile links.</p>
          )}

          {isRejected && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 mt-2">
              <p className="text-sm text-destructive">Your request was rejected.</p>
              {data.adminNotes && <p className="text-xs text-muted-foreground mt-1">Admin notes: {data.adminNotes}</p>}
            </div>
          )}

          {isApproved && (
            <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 mt-2 space-y-2">
              <p className="text-sm text-green-700 dark:text-green-400 font-medium flex items-center gap-2">
                <CheckCircle size={14} /> Your profiles are live in the community directory!
              </p>
              {data.instagramLink && (
                <a href={data.instagramLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline flex items-center gap-1">
                  <Instagram size={12} /> {data.instagramLink}
                </a>
              )}
              {data.youtubeLink && (
                <a href={data.youtubeLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline flex items-center gap-1">
                  <Youtube size={12} /> {data.youtubeLink}
                </a>
              )}
              {data.linkedinLink && (
                <div className="flex items-center gap-2">
                  <a href={data.linkedinLink} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline flex items-center gap-1">
                    <Linkedin size={12} /> {data.linkedinLink}
                  </a>
                  <Badge variant="outline" className="text-[10px] gap-1 h-5">
                    {data.linkedinVisibility === 'Public' ? <><Globe size={9} /> Public</> : <><Lock size={9} /> Members Only</>}
                  </Badge>
                </div>
              )}
            </div>
          )}

          {/* Current links display for pending/rejected */}
          {!isApproved && (data.instagramLink || data.youtubeLink || data.linkedinLink) && (
            <div className="mt-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Submitted Links:</p>
              {data.instagramLink && <p className="text-xs text-muted-foreground flex items-center gap-1"><Instagram size={11} /> {data.instagramLink}</p>}
              {data.youtubeLink && <p className="text-xs text-muted-foreground flex items-center gap-1"><Youtube size={11} /> {data.youtubeLink}</p>}
              {data.linkedinLink && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Linkedin size={11} /> {data.linkedinLink}
                  <span className="text-[10px] opacity-70">({data.linkedinVisibility ?? 'Members Only'})</span>
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {isApproved && !editing && (
        <Button variant="outline" onClick={() => setEditing(true)} className="w-full gap-2">
          <Pencil size={15} /> Edit My Links
        </Button>
      )}

      {editing && (
        <Card className="border-border border-primary/30">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2"><Pencil size={18} /> Edit Links</CardTitle>
            <CardDescription className="text-amber-600 dark:text-amber-400 font-medium">
              ⚠️ Editing your links will reset your status to Pending. Admin must re-approve before your updated links go live.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <LinkInputs igLink={igLink} ytLink={ytLink} liLink={liLink} liVisibility={liVisibility}
              setIgLink={setIgLink} setYtLink={setYtLink} setLiLink={setLiLink} setLiVisibility={setLiVisibility} />
            <div className="flex gap-2">
              <Button onClick={handleEditLinks} disabled={submitting || (!igLink.trim() && !ytLink.trim() && !liLink.trim())} className="flex-1 gap-2">
                {submitting ? <Spinner /> : <CheckCircle size={15} />}
                {submitting ? 'Submitting…' : 'Submit for Re-Approval'}
              </Button>
              <Button variant="outline" onClick={() => { setEditing(false); setIgLink(data.instagramLink ?? ''); setYtLink(data.youtubeLink ?? ''); setLiLink(data.linkedinLink ?? ''); setLiVisibility((data.linkedinVisibility as 'Members Only' | 'Public') ?? 'Members Only'); }}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Reusable sub-components ──

function DeclarationBox() {
  return (
    <div className="bg-muted/50 border border-border rounded-lg p-4">
      <h3 className="font-semibold text-sm text-foreground mb-2 flex items-center gap-2">
        <AlertTriangle size={14} className="text-amber-500" /> Self-Declaration & Acknowledgement
      </h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{DECLARATION_TEXT}</p>
    </div>
  );
}

function LinkInputs({ igLink, ytLink, liLink, liVisibility, setIgLink, setYtLink, setLiLink, setLiVisibility }: {
  igLink: string; ytLink: string; liLink: string; liVisibility: 'Members Only' | 'Public';
  setIgLink: (v: string) => void; setYtLink: (v: string) => void; setLiLink: (v: string) => void; setLiVisibility: (v: 'Members Only' | 'Public') => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs font-medium text-foreground flex items-center gap-1.5 mb-1.5">
          <Instagram size={13} /> Instagram Profile Link
        </label>
        <Input placeholder="https://instagram.com/yourusername" value={igLink} onChange={e => setIgLink(e.target.value)} />
      </div>
      <div>
        <label className="text-xs font-medium text-foreground flex items-center gap-1.5 mb-1.5">
          <Youtube size={13} /> YouTube Channel Link
        </label>
        <Input placeholder="https://youtube.com/@yourchannel" value={ytLink} onChange={e => setYtLink(e.target.value)} />
      </div>
      <div>
        <label className="text-xs font-medium text-foreground flex items-center gap-1.5 mb-1.5">
          <Linkedin size={13} /> LinkedIn Profile Link
        </label>
        <Input placeholder="https://linkedin.com/in/yourprofile" value={liLink} onChange={e => setLiLink(e.target.value)} />
      </div>
      {liLink.trim() && (
        <div className="bg-muted/50 border border-border rounded-lg p-3">
          <label className="text-xs font-medium text-foreground flex items-center gap-1.5 mb-2">
            <Globe size={13} /> LinkedIn Visibility
          </label>
          <Select value={liVisibility} onValueChange={v => setLiVisibility(v as 'Members Only' | 'Public')}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Members Only">
                <span className="flex items-center gap-1.5"><Lock size={12} /> Members Only</span>
              </SelectItem>
              <SelectItem value="Public">
                <span className="flex items-center gap-1.5"><Globe size={12} /> Public View</span>
              </SelectItem>
            </SelectContent>
          </Select>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            {liVisibility === 'Members Only'
              ? 'Your LinkedIn profile will only be visible to logged-in community members.'
              : 'Your LinkedIn profile will be visible to everyone, including non-members.'}
          </p>
        </div>
      )}
      <p className="text-xs text-muted-foreground">Provide at least one link. All fields are optional individually.</p>
    </div>
  );
}

function AgreementCheckbox({ agreed, setAgreed }: { agreed: boolean; setAgreed: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer group">
      <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="mt-1 accent-primary w-4 h-4" />
      <span className="text-sm text-foreground group-hover:text-primary transition-colors">
        I have read and agree to the above declaration. I confirm these are my own accounts.
      </span>
    </label>
  );
}

function Spinner() {
  return <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />;
}
