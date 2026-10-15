import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { matchLabDecide, matchLabReport } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@project/components/ui/dialog';
import ChipPicker from './ChipPicker';
import { REJECT_REASONS, REPORT_REASONS } from '@/lib/matchLabOptions';

/** Shared dialog: pick a reason + details. Used for rejecting and reporting. */
function ReasonDialog({ open, onOpenChange, title, description, reasons, cta, destructive, requireDetails, onSubmit }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; reasons: string[];
  cta: string; destructive?: boolean; requireDetails?: boolean; onSubmit: (reason: string, details: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = !!reason && (!requireDetails || reason !== 'Other' || details.trim().length > 0);
  const submit = async () => {
    setBusy(true);
    try { await onSubmit(reason, details); onOpenChange(false); setReason(''); setDetails(''); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        <ChipPicker options={reasons} value={reason ? [reason] : []} onChange={v => setReason(v[v.length - 1] ?? '')} />
        <Textarea rows={3} placeholder={reason === 'Other' ? 'Please tell us more (required)' : 'Anything else? (optional)'} value={details} onChange={e => setDetails(e.target.value)} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant={destructive ? 'destructive' : 'default'} disabled={!valid || busy} onClick={submit}>
            {busy && <Loader2 className="w-4 h-4 animate-spin mr-2" />}{cta}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RejectDialog({ matchId, open, onOpenChange, onDone }: { matchId: string; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  return (
    <ReasonDialog open={open} onOpenChange={onOpenChange} title="Pass on this match" requireDetails destructive cta="Reject match"
      description="A reason is required — it stays private and helps us suggest better matches." reasons={REJECT_REASONS}
      onSubmit={async (r, d) => { await matchLabDecide({ matchId, decision: 'Rejected', reason: d.trim() ? `${r}: ${d.trim()}` : r }); onDone(); }} />
  );
}

export function ReportDialog({ matchId, open, onOpenChange }: { matchId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <ReasonDialog open={open} onOpenChange={onOpenChange} title="Report a concern" cta="Send to admins" requireDetails
      description="Only admins see this. Your match is not notified." reasons={REPORT_REASONS}
      onSubmit={async (r, d) => { await matchLabReport({ matchId, reason: r, details: d }); toast.success('Report sent. An admin will follow up.'); }} />
  );
}
