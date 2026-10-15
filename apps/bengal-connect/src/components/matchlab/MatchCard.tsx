import { useState } from 'react';
import { toast } from 'sonner';
import { Flag, Heart, X, Sparkles, ExternalLink } from 'lucide-react';
import { matchLabDecide } from 'zitejs/api';
import type { MatchLabGetMyStateOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import JourneyPanel from './JourneyPanel';
import { RejectDialog, ReportDialog } from './MatchDialogs';

type State = MatchLabGetMyStateOutputType;
type Match = State['matches'][0];

const STATUS: Record<string, { label: string; cls: string }> = {
  Shared: { label: 'New match', cls: 'bg-primary/10 text-primary' },
  Active: { label: 'Active 💞', cls: 'bg-emerald-500/10 text-emerald-700' },
  Continuing: { label: 'Continuing 🎉', cls: 'bg-emerald-500/10 text-emerald-700' },
  Declined: { label: 'Not this time', cls: 'bg-muted text-muted-foreground' },
  Closed: { label: 'Closed', cls: 'bg-muted text-muted-foreground' },
};

export default function MatchCard({ match, prompts, onChange }: { match: Match; prompts: State['prompts']; onChange: () => void }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const p = match.partner;
  const st = STATUS[match.status] ?? { label: match.status, cls: 'bg-muted' };
  const journey = ['Active', 'Continuing', 'Closed'].includes(match.status);

  const accept = async () => {
    setAccepting(true);
    try {
      const r = await matchLabDecide({ matchId: match.id, decision: 'Accepted' });
      toast.success(r.status === 'Active' ? "It's mutual! Your journey begins 💞" : 'Accepted — waiting for your match to decide');
      onChange();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Could not save'); }
    finally { setAccepting(false); }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-sm">
      <div className="flex items-start gap-4">
        {p.photoUrl
          ? <img src={p.photoUrl} alt="" className="w-16 h-16 rounded-full object-cover shrink-0" />
          : <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl font-bold shrink-0">{p.displayName[0]}</div>}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-lg">{p.displayName}{p.age ? `, ${p.age}` : ''}</h3>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st.cls}`}>{st.label}</span>
          </div>
          <p className="text-sm text-muted-foreground">{[p.profession, p.location].filter(Boolean).join(' · ')}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{match.weekLabel}</p>
        </div>
        {match.status !== 'Declined' && (
          <Button variant="ghost" size="icon" title="Report a concern" onClick={() => setReportOpen(true)}><Flag className="w-4 h-4" /></Button>
        )}
      </div>
      {match.sharedHighlights && (
        <p className="text-sm rounded-lg bg-accent/40 px-3 py-2"><Sparkles className="inline w-4 h-4 mr-1 text-primary" />{match.sharedHighlights}</p>
      )}
      {p.aboutMe && <p className="text-sm">{p.aboutMe}</p>}
      <div className="flex flex-wrap gap-1.5">
        {[...p.hobbies, ...p.personality].map(t => <Badge key={t} variant="secondary" className="font-normal">{t}</Badge>)}
      </div>
      {p.partnerExpectations && <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Looking for: </span>{p.partnerExpectations}</p>}
      {p.socialLink && <a href={p.socialLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline">Social profile <ExternalLink className="w-3 h-3" /></a>}

      {match.status === 'Shared' && match.myDecision === 'Pending' && (
        <div className="flex gap-2">
          <Button className="flex-1" disabled={accepting} onClick={accept}><Heart className="w-4 h-4 mr-1" />Accept</Button>
          <Button className="flex-1" variant="outline" onClick={() => setRejectOpen(true)}><X className="w-4 h-4 mr-1" />Reject</Button>
        </div>
      )}
      {match.status === 'Shared' && match.myDecision === 'Accepted' && <p className="text-sm text-muted-foreground">You accepted · waiting for your match to decide privately.</p>}
      {journey && <JourneyPanel match={match} prompts={prompts} onChange={onChange} />}

      <RejectDialog matchId={match.id} open={rejectOpen} onOpenChange={setRejectOpen} onDone={() => { toast('Thanks — your feedback helps us match better.'); onChange(); }} />
      <ReportDialog matchId={match.id} open={reportOpen} onOpenChange={setReportOpen} />
    </div>
  );
}
