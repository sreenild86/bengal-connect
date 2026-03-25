import { useEffect, useState } from 'react';
import { adminGetInfluencerRequests, adminUpdateInfluencerRequest } from 'zite-endpoints-sdk';
import type { AdminGetInfluencerRequestsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { CheckCircle, XCircle, Instagram, ExternalLink, Trash2, RotateCcw, RefreshCw } from 'lucide-react';

type Request = AdminGetInfluencerRequestsOutputType['requests'][0];

export default function InfluencerRequestsPanel() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [acting, setActing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; action: 'clearLink' | 'revoke' } | null>(null);

  const load = () => {
    setLoading(true);
    adminGetInfluencerRequests({}).then(r => setRequests(r.requests)).catch(() => toast.error('Failed to load')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleAction = async (id: string, status: 'Approved' | 'Rejected') => {
    setActing(id);
    try {
      await adminUpdateInfluencerRequest({ id, status, adminNotes: notes[id] ?? undefined });
      toast.success(`Request ${status.toLowerCase()}`);
      load();
    } catch { toast.error('Action failed'); }
    setActing(null);
  };

  const handleClearLink = async (id: string) => {
    setActing(id);
    try {
      await adminUpdateInfluencerRequest({ id, clearInstagramLink: true });
      toast.success('Instagram link removed');
      load();
    } catch { toast.error('Action failed'); }
    setActing(null);
    setConfirm(null);
  };

  const handleRevoke = async (id: string) => {
    setActing(id);
    try {
      await adminUpdateInfluencerRequest({ id, status: 'Pending', clearInstagramLink: true });
      toast.success('Approval revoked — status reset to Pending');
      load();
    } catch { toast.error('Action failed'); }
    setActing(null);
    setConfirm(null);
  };

  const refreshBtn = (
    <Button size="sm" variant="outline" onClick={load} disabled={loading} className="gap-1.5">
      <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
    </Button>
  );

  if (loading && requests.length === 0) return <><div className="flex justify-end mb-3">{refreshBtn}</div><Skeleton className="h-40 rounded-xl" /></>;

  if (requests.length === 0) {
    return (
      <div>
        <div className="flex justify-end mb-3">{refreshBtn}</div>
        <div className="text-center py-12 text-muted-foreground">
          <Instagram size={36} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">No influencer requests yet.</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="flex justify-end mb-3">{refreshBtn}</div>
    <div className="space-y-3">
      {requests.map(req => (
        <div key={req.id} className="border border-border rounded-xl p-4 bg-card space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {req.profilePhotoUrl ? (
                <img src={req.profilePhotoUrl} alt="" className="w-10 h-10 rounded-full object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-sm font-bold">{req.memberName.charAt(0)}</div>
              )}
              <div>
                <p className="font-semibold text-sm text-foreground">{req.memberName}</p>
                <p className="text-xs text-muted-foreground">{req.memberEmail}</p>
              </div>
            </div>
            <Badge variant={req.status === 'Pending' ? 'secondary' : req.status === 'Approved' ? 'default' : 'destructive'}>
              {req.status}
            </Badge>
          </div>

          <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-2.5 leading-relaxed">{req.declaration}</p>

          {req.instagramLink && (
            <a href={req.instagramLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-pink-500 hover:underline">
              <Instagram size={12} /> {req.instagramLink} <ExternalLink size={10} />
            </a>
          )}

          {req.requestedAt && <p className="text-xs text-muted-foreground">Requested: {new Date(req.requestedAt).toLocaleDateString()}</p>}

          {req.status === 'Pending' && (
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Input
                placeholder="Admin notes (optional)"
                value={notes[req.id] ?? ''}
                onChange={e => setNotes(prev => ({ ...prev, [req.id]: e.target.value }))}
                className="text-xs"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => handleAction(req.id, 'Approved')} disabled={acting === req.id} className="gap-1.5">
                  <CheckCircle size={14} /> Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => handleAction(req.id, 'Rejected')} disabled={acting === req.id} className="gap-1.5">
                  <XCircle size={14} /> Reject
                </Button>
              </div>
            </div>
          )}

          {(req.status === 'Approved' || req.status === 'Rejected') && (
            <div className="flex flex-wrap gap-2 pt-1 border-t border-border mt-2">
              {req.status === 'Approved' && req.instagramLink && (
                <Button size="sm" variant="outline" onClick={() => setConfirm({ id: req.id, action: 'clearLink' })} disabled={acting === req.id} className="gap-1.5 text-xs">
                  <Trash2 size={13} /> Remove Insta Link
                </Button>
              )}
              {req.status === 'Approved' && (
                <Button size="sm" variant="outline" onClick={() => setConfirm({ id: req.id, action: 'revoke' })} disabled={acting === req.id} className="gap-1.5 text-xs text-destructive border-destructive/30 hover:bg-destructive/10">
                  <RotateCcw size={13} /> Revoke Approval
                </Button>
              )}
              {req.status === 'Rejected' && (
                <Button size="sm" variant="outline" onClick={() => handleAction(req.id, 'Approved')} disabled={acting === req.id} className="gap-1.5 text-xs">
                  <CheckCircle size={13} /> Approve
                </Button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>

      <AlertDialog open={!!confirm} onOpenChange={open => { if (!open) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.action === 'clearLink' ? 'Remove Instagram Link?' : 'Revoke Approval?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.action === 'clearLink'
                ? 'This will remove the Instagram link from this member. They will need to re-submit it. Their profile will be hidden from the public influencer page.'
                : 'This will reset the member back to Pending status, remove their Instagram link, and hide them from the public influencer directory.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirm) return;
                if (confirm.action === 'clearLink') handleClearLink(confirm.id);
                else handleRevoke(confirm.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
