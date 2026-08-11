import { useEffect, useState } from 'react';
import { adminGetContactRequests, adminUpdateContactRequest } from 'zitejs/api';
import type { AdminGetContactRequestsOutputType } from 'zitejs/api';
import { Badge } from '@project/components/ui/badge';
import { Button } from '@project/components/ui/button';
import { Skeleton } from '@project/components/ui/skeleton';
import { Textarea } from '@project/components/ui/textarea';
import { toast } from 'sonner';
import { CheckCircle2, XCircle, Clock, MessageSquare } from 'lucide-react';

type Request = AdminGetContactRequestsOutputType['requests'][0];

const STATUS_CONFIG: Record<string, { color: string; icon: typeof Clock }> = {
  Pending: { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: Clock },
  Approved: { color: 'bg-green-100 text-green-800 border-green-200', icon: CheckCircle2 },
  Rejected: { color: 'bg-red-100 text-red-800 border-red-200', icon: XCircle },
};

export default function ContactRequestsPanel() {
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all');
  const [actioning, setActioning] = useState<string | null>(null);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');

  const load = () => {
    setLoading(true);
    adminGetContactRequests({})
      .then(res => setRequests(res.requests))
      .catch(() => toast.error('Failed to load contact requests'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleAction = async (id: string, status: 'Approved' | 'Rejected', notes?: string) => {
    setActioning(id);
    try {
      await adminUpdateContactRequest({ id, status, adminNotes: notes });
      toast.success(`Request ${status.toLowerCase()}`);
      setNoteId(null);
      setNoteText('');
      load();
    } catch {
      toast.error('Failed to update request');
    } finally {
      setActioning(null);
    }
  };

  const filtered = filter === 'all' ? requests : requests.filter(r => r.status === filter);
  const pendingCount = requests.filter(r => r.status === 'Pending').length;

  if (loading) return <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;

  return (
    <div className="space-y-4">
      {/* Filter tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['all', 'Pending', 'Approved', 'Rejected'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              filter === f
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-border text-muted-foreground hover:border-primary/50'
            }`}
          >
            {f === 'all' ? `All (${requests.length})` : `${f} (${requests.filter(r => r.status === f).length})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-3xl mb-2">📭</p>
          <p className="text-sm">No {filter === 'all' ? '' : filter.toLowerCase() + ' '}contact requests</p>
        </div>
      )}

      {/* Request cards */}
      <div className="space-y-3">
        {filtered.map(req => {
          const cfg = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.Pending;
          const Icon = cfg.icon;
          const isPending = req.status === 'Pending';

          return (
            <div key={req.id} className="border border-border rounded-xl bg-card overflow-hidden">
              <div className="px-4 py-3.5">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {req.requesterName} <span className="text-muted-foreground font-normal">wants to contact</span> {req.targetMemberName}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {req.requesterEmail} → {req.targetProfession}
                    </p>
                  </div>
                  <Badge variant="outline" className={`shrink-0 text-[10px] gap-1 ${cfg.color}`}>
                    <Icon size={11} /> {req.status}
                  </Badge>
                </div>

                {/* Reason */}
                <div className="bg-muted/40 rounded-lg px-3 py-2 mb-2">
                  <p className="text-xs text-muted-foreground font-medium mb-0.5">Reason:</p>
                  <p className="text-sm text-foreground">{req.reason}</p>
                </div>

                {req.adminNotes && (
                  <div className="bg-primary/5 rounded-lg px-3 py-2 mb-2">
                    <p className="text-xs text-primary font-medium mb-0.5">Admin Notes:</p>
                    <p className="text-sm text-foreground">{req.adminNotes}</p>
                  </div>
                )}

                {req.requestedAt && (
                  <p className="text-[10px] text-muted-foreground">
                    {new Date(req.requestedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                )}

                {/* Actions */}
                {isPending && (
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border">
                    {noteId === req.id ? (
                      <div className="flex-1 space-y-2">
                        <Textarea
                          value={noteText}
                          onChange={e => setNoteText(e.target.value)}
                          placeholder="Optional admin note..."
                          rows={2}
                          className="text-sm"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleAction(req.id, 'Approved', noteText)}
                            disabled={actioning === req.id}
                            className="gap-1"
                          >
                            <CheckCircle2 size={13} /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleAction(req.id, 'Rejected', noteText)}
                            disabled={actioning === req.id}
                            className="gap-1"
                          >
                            <XCircle size={13} /> Reject
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setNoteId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleAction(req.id, 'Approved')}
                          disabled={actioning === req.id}
                          className="gap-1"
                        >
                          <CheckCircle2 size={13} /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleAction(req.id, 'Rejected')}
                          disabled={actioning === req.id}
                          className="gap-1"
                        >
                          <XCircle size={13} /> Reject
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setNoteId(req.id); setNoteText(''); }}
                          className="gap-1 ml-auto"
                        >
                          <MessageSquare size={13} /> Add Note
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
