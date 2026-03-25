import { useEffect, useState } from 'react';
import { adminGetFormSubmissions, adminUpdateSubmissionStatus, adminDeleteSubmission } from 'zite-endpoints-sdk';
import type { AdminGetFormSubmissionsOutputType } from 'zite-endpoints-sdk';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { ClipboardList, Eye, Trash2, CheckCircle2, Clock, Search, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

type Submission = AdminGetFormSubmissionsOutputType['submissions'][0];
type FormOption = AdminGetFormSubmissionsOutputType['forms'][0];

function parseResponses(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

function SubmissionDetailDialog({ submission, open, onClose, onMarkReviewed }: {
  submission: Submission | null;
  open: boolean;
  onClose: () => void;
  onMarkReviewed: (id: string) => void;
}) {
  if (!submission) return null;
  const responses = parseResponses(submission.responses);
  const entries = Object.entries(responses);

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList size={18} />
            {submission.formName}
          </DialogTitle>
        </DialogHeader>

        {/* Meta info */}
        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground border-b border-border pb-3">
          {submission.submittedByName && (
            <span>👤 <span className="font-medium text-foreground">{submission.submittedByName}</span></span>
          )}
          {submission.submittedByEmail && (
            <span>📧 {submission.submittedByEmail}</span>
          )}
          {submission.submittedAt && (
            <span>🕐 {format(new Date(submission.submittedAt), 'dd MMM yyyy, h:mm a')}</span>
          )}
          <span>
            {submission.status === 'Reviewed'
              ? <span className="inline-flex items-center gap-1 text-green-600 font-medium"><CheckCircle2 size={13} />Reviewed</span>
              : <span className="inline-flex items-center gap-1 text-amber-600 font-medium"><Clock size={13} />New</span>}
          </span>
        </div>

        {/* Responses */}
        <div className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No response data recorded.</p>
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

        {/* Actions */}
        <div className="flex gap-2 pt-2 border-t border-border">
          {submission.status !== 'Reviewed' && (
            <Button size="sm" className="flex-1" onClick={() => { onMarkReviewed(submission.id); onClose(); }}>
              <CheckCircle2 size={14} className="mr-1.5" />Mark as Reviewed
            </Button>
          )}
          <Button size="sm" variant="outline" className="flex-1" onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function FormSubmissionsPanel() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterForm, setFilterForm] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'New' | 'Reviewed'>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Submission | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminGetFormSubmissions({ status: filterStatus });
      setSubmissions(res.submissions);
      setForms(res.forms);
    } catch { toast.error('Failed to load submissions'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filterStatus]);

  const handleMarkReviewed = async (id: string) => {
    try {
      await adminUpdateSubmissionStatus({ id, status: 'Reviewed' });
      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: 'Reviewed' } : s));
      toast.success('Marked as reviewed');
    } catch { toast.error('Failed to update status'); }
  };

  const handleMarkNew = async (id: string) => {
    try {
      await adminUpdateSubmissionStatus({ id, status: 'New' });
      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: 'New' } : s));
      toast.success('Marked as new');
    } catch { toast.error('Failed to update status'); }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminDeleteSubmission({ id });
      setSubmissions(prev => prev.filter(s => s.id !== id));
      toast.success('Submission deleted');
    } catch { toast.error('Failed to delete'); }
  };

  const filtered = submissions.filter(s => {
    if (filterForm !== 'all' && s.formId !== filterForm) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      s.formName.toLowerCase().includes(q) ||
      (s.submittedByEmail ?? '').toLowerCase().includes(q) ||
      (s.responses ?? '').toLowerCase().includes(q)
    );
  });

  const newCount = submissions.filter(s => s.status === 'New').length;

  return (
    <div className="space-y-4">
      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: 'Total', value: submissions.length, icon: '📋' },
          { label: 'New', value: newCount, icon: '🔔', highlight: newCount > 0 },
          { label: 'Reviewed', value: submissions.length - newCount, icon: '✅' },
        ].map(stat => (
          <div key={stat.label}
            className={`rounded-xl border px-4 py-3 flex items-center gap-3 ${stat.highlight ? 'border-amber-300 bg-amber-50' : 'border-border bg-card'}`}>
            <span className="text-xl">{stat.icon}</span>
            <div>
              <p className={`text-xl font-bold leading-none ${stat.highlight ? 'text-amber-700' : ''}`}>{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by email, response…" className="pl-8 h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterForm} onValueChange={setFilterForm}>
          <SelectTrigger className="h-9 text-sm w-48">
            <SelectValue placeholder="All forms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Forms</SelectItem>
            {forms.map(f => <SelectItem key={f.id} value={f.id}>{f.formName}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={v => setFilterStatus(v as 'all' | 'New' | 'Reviewed')}>
          <SelectTrigger className="h-9 text-sm w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="New">New</SelectItem>
            <SelectItem value="Reviewed">Reviewed</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" className="h-9" onClick={load}>
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground">
          <ClipboardList size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No submissions found</p>
          <p className="text-sm mt-1">Responses will appear here once people submit your forms.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(sub => {
            const responses = parseResponses(sub.responses);
            const preview = Object.values(responses).filter(Boolean).slice(0, 2).join(' · ');
            return (
              <div key={sub.id}
                className="flex items-start gap-3 border border-border rounded-xl px-4 py-3 bg-card hover:bg-muted/30 transition-colors">
                {/* Status dot */}
                <div className="mt-1 shrink-0">
                  {sub.status === 'New'
                    ? <span className="w-2 h-2 rounded-full bg-amber-400 block mt-0.5" />
                    : <span className="w-2 h-2 rounded-full bg-green-400 block mt-0.5" />}
                </div>

                {/* Main content */}
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setSelected(sub)}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm">{sub.formName}</span>
                    <Badge variant="outline" className={`text-xs ${sub.status === 'New' ? 'border-amber-300 text-amber-700 bg-amber-50' : 'border-green-300 text-green-700 bg-green-50'}`}>
                      {sub.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">
                    {sub.submittedByName && <span className="mr-2 font-medium text-foreground">👤 {sub.submittedByName}</span>}
                    {sub.submittedByEmail && <span className="mr-2">📧 {sub.submittedByEmail}</span>}
                    {sub.submittedAt && <span>{format(new Date(sub.submittedAt), 'dd MMM yyyy, h:mm a')}</span>}
                  </p>
                  {preview && (
                    <p className="text-xs text-muted-foreground/70 mt-1 truncate">{preview}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="View details" onClick={() => setSelected(sub)}>
                    <Eye size={14} />
                  </Button>
                  {sub.status === 'New' ? (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600" title="Mark reviewed"
                      onClick={() => handleMarkReviewed(sub.id)}>
                      <CheckCircle2 size={14} />
                    </Button>
                  ) : (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600" title="Mark as new"
                      onClick={() => handleMarkNew(sub.id)}>
                      <Clock size={14} />
                    </Button>
                  )}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                        <Trash2 size={14} />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete this submission?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently remove the response from {sub.submittedByEmail ?? 'this user'}. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction className="bg-destructive text-destructive-foreground"
                          onClick={() => handleDelete(sub.id)}>Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail modal */}
      <SubmissionDetailDialog
        submission={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
        onMarkReviewed={handleMarkReviewed}
      />
    </div>
  );
}
