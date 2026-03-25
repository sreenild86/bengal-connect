import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { useNavigate } from 'react-router-dom';
import { getMySubmissions, GetMySubmissionsOutputType } from 'zite-endpoints-sdk';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClipboardList, CheckCircle2, Clock, Eye, RefreshCw, FileText } from 'lucide-react';
import { format } from 'date-fns';

type Submission = GetMySubmissionsOutputType['submissions'][0];

function parseResponses(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

function SubmissionDetailDialog({ submission, open, onClose }: {
  submission: Submission | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!submission) return null;
  const responses = parseResponses(submission.responses);
  const entries = Object.entries(responses);
  const isReviewed = submission.status === 'Reviewed';

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText size={18} />
            {submission.formName}
          </DialogTitle>
        </DialogHeader>

        {/* Status banner */}
        <div className={`rounded-lg px-4 py-3 flex items-center gap-3 ${isReviewed ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
          {isReviewed
            ? <CheckCircle2 className="text-green-600 shrink-0" size={20} />
            : <Clock className="text-amber-600 shrink-0" size={20} />}
          <div>
            <p className={`font-semibold text-sm ${isReviewed ? 'text-green-700' : 'text-amber-700'}`}>
              {isReviewed ? 'Reviewed by Admin' : 'Pending Review'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isReviewed && submission.reviewedAt
                ? `Reviewed on ${format(new Date(submission.reviewedAt), 'dd MMM yyyy, h:mm a')}`
                : 'Your submission is being reviewed by our team.'}
            </p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Submitted: {submission.submittedAt
            ? format(new Date(submission.submittedAt), 'dd MMM yyyy, h:mm a')
            : 'Unknown'}
        </p>

        {/* Responses */}
        <div className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No response data available.</p>
          ) : entries.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border bg-muted/30 px-4 py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
              </p>
              <p className="text-sm text-foreground whitespace-pre-wrap break-words">
                {value || <span className="italic text-muted-foreground">—</span>}
              </p>
            </div>
          ))}
        </div>

        <Button variant="outline" onClick={onClose} className="w-full">Close</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function MySubmissionsPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Submission | null>(null);

  useEffect(() => {
    if (!isLoading && !user) {
      loginWithRedirect({ redirectUrl: window.location.href });
    }
  }, [isLoading, user, loginWithRedirect]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getMySubmissions({});
      setSubmissions(res.submissions);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  if (isLoading || !user) return null;

  const newCount = submissions.filter(s => s.status === 'New').length;
  const reviewedCount = submissions.filter(s => s.status === 'Reviewed').length;

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList size={24} className="text-primary" />
            My Form Submissions
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track the review status of your submitted forms
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? 'animate-spin mr-1.5' : 'mr-1.5'} />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Total Submitted', value: submissions.length, icon: '📋', highlight: false },
          { label: 'Pending Review', value: newCount, icon: '⏳', highlight: newCount > 0, color: 'amber' },
          { label: 'Reviewed', value: reviewedCount, icon: '✅', highlight: reviewedCount > 0, color: 'green' },
        ].map(stat => (
          <div key={stat.label}
            className={`rounded-xl border px-3 py-4 flex flex-col items-center text-center gap-1
              ${stat.color === 'amber' && stat.highlight ? 'border-amber-200 bg-amber-50/60' :
                stat.color === 'green' && stat.highlight ? 'border-green-200 bg-green-50/60' :
                'border-border bg-card'}`}>
            <span className="text-2xl">{stat.icon}</span>
            <p className={`text-2xl font-bold leading-none
              ${stat.color === 'amber' && stat.highlight ? 'text-amber-700' :
                stat.color === 'green' && stat.highlight ? 'text-green-700' : ''}`}>
              {stat.value}
            </p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Reviewed notification banner */}
      {reviewedCount > 0 && (
        <div className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-3">
          <CheckCircle2 className="text-green-600 shrink-0" size={18} />
          <p className="text-sm text-green-700">
            <span className="font-semibold">{reviewedCount} of your submission{reviewedCount > 1 ? 's have' : ' has'} been reviewed</span> by the admin team. Click on any entry to see details.
          </p>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">{Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : submissions.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <ClipboardList size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No submissions yet</p>
          <p className="text-sm mt-1">Your form submissions will appear here once you submit a form.</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate('/')}>
            Go to Home
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {submissions.map(sub => {
            const isReviewed = sub.status === 'Reviewed';
            const responses = parseResponses(sub.responses);
            const preview = Object.values(responses).filter(Boolean).slice(0, 2).join(' · ');
            return (
              <div key={sub.id}
                className="flex items-start gap-3 border border-border rounded-xl px-4 py-3 bg-card hover:bg-muted/20 transition-colors cursor-pointer"
                onClick={() => setSelected(sub)}>
                {/* Status indicator */}
                <div className="mt-1 shrink-0">
                  {isReviewed
                    ? <CheckCircle2 size={18} className="text-green-500" />
                    : <Clock size={18} className="text-amber-500" />}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm">{sub.formName}</span>
                    <Badge variant="outline"
                      className={`text-xs ${isReviewed
                        ? 'border-green-300 text-green-700 bg-green-50'
                        : 'border-amber-300 text-amber-700 bg-amber-50'}`}>
                      {isReviewed ? '✓ Reviewed' : '⏳ Pending'}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    {sub.submittedAt && (
                      <span className="text-xs text-muted-foreground">
                        Submitted: {format(new Date(sub.submittedAt), 'dd MMM yyyy, h:mm a')}
                      </span>
                    )}
                    {isReviewed && sub.reviewedAt && (
                      <span className="text-xs text-green-600 font-medium">
                        Reviewed: {format(new Date(sub.reviewedAt), 'dd MMM yyyy')}
                      </span>
                    )}
                  </div>
                  {preview && (
                    <p className="text-xs text-muted-foreground/70 mt-1 truncate">{preview}</p>
                  )}
                </div>

                <Eye size={16} className="text-muted-foreground shrink-0 mt-1" />
              </div>
            );
          })}
        </div>
      )}

      <SubmissionDetailDialog
        submission={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
