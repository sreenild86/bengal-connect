import { useEffect, useState } from 'react';
import { useAuth } from 'zite-auth-sdk';
import { useSearchParams } from 'react-router-dom';
import { volunteerGetSubmissions, volunteerUpdateStatus, volunteerSendNote } from 'zite-endpoints-sdk';
import type { VolunteerGetSubmissionsOutputType } from 'zite-endpoints-sdk';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  ClipboardList, Eye, CheckCircle2, Clock, RefreshCw,
  Search, ImageIcon, ExternalLink, MessageSquare, Send, HandHeart, MapPin,
} from 'lucide-react';
import { format } from 'date-fns';
import ZoneMembersPanel from '@/components/volunteer/ZoneMembersPanel';

type Submission = VolunteerGetSubmissionsOutputType['submissions'][0];
type FormOption = VolunteerGetSubmissionsOutputType['forms'][0];

function parseResponses(raw?: string): Record<string, string> {
  if (!raw) return {};
  try { return JSON.parse(raw) as Record<string, string>; } catch { return {}; }
}

function parseImageUrls(value: string): string[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed as string[];
  } catch {}
  try {
    const url = new URL(value);
    if (/\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?.*)?$/i.test(url.pathname) ||
        url.hostname.includes('zite.com') || url.hostname.includes('zite.so') || url.hostname.includes('uploads.')) {
      return [value];
    }
  } catch {}
  return null;
}

function ResponseValue({ value }: { value: string }) {
  if (!value) return <span className="italic text-muted-foreground">—</span>;
  const imageUrls = parseImageUrls(value);
  if (imageUrls) {
    return (
      <div className="space-y-2 mt-1">
        <div className={`grid gap-2 ${imageUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {imageUrls.map((url, idx) => (
            <div key={idx} className="relative group">
              <img src={url} alt={`Upload ${idx + 1}`} className="w-full rounded-lg border border-border shadow-sm object-contain max-h-56 bg-muted/30" onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
              <a href={url} target="_blank" rel="noopener noreferrer" className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-background/80 backdrop-blur-sm border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-primary hover:text-primary-foreground" title="Open full size">
                <ExternalLink size={11} />
              </a>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return <p className="text-sm text-foreground whitespace-pre-wrap break-words">{value}</p>;
}

/* ─── Submission Detail Dialog ─── */
function SubmissionDetailDialog({ submission, open, onClose, onMarkReviewed, onNoteSent }: {
  submission: Submission | null;
  open: boolean;
  onClose: () => void;
  onMarkReviewed: (id: string) => void;
  onNoteSent: (id: string, note: string) => void;
}) {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (submission) setNote(String(submission.adminNote ?? ''));
  }, [submission]);

  if (!submission) return null;
  const responses = parseResponses(submission.responses);
  const entries = Object.entries(responses);

  const handleSendNote = async () => {
    if (!note.trim()) { toast.error('Please write a note before sending.'); return; }
    setSending(true);
    try {
      await volunteerSendNote({ id: submission.id, note: note.trim() });
      onNoteSent(submission.id, note.trim());
      toast.success('Note sent to member!');
    } catch { toast.error('Failed to send note'); }
    finally { setSending(false); }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList size={18} />
            {String(submission.formName ?? '')}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground border-b border-border pb-3">
          {submission.submittedByName && (
            <span>👤 <span className="font-medium text-foreground">{String(submission.submittedByName)}</span></span>
          )}
          {submission.submittedByEmail && <span>📧 {String(submission.submittedByEmail)}</span>}
          {submission.submittedAt && (
            <span>🕐 {(() => { try { return format(new Date(submission.submittedAt), 'dd MMM yyyy, h:mm a'); } catch { return '—'; } })()}</span>
          )}
          <span>
            {submission.status === 'Reviewed'
              ? <span className="inline-flex items-center gap-1 text-green-600 font-medium"><CheckCircle2 size={13} />Reviewed</span>
              : <span className="inline-flex items-center gap-1 text-amber-600 font-medium"><Clock size={13} />New</span>}
          </span>
        </div>

        <div className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No response data recorded.</p>
          ) : entries.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-border bg-muted/30 px-4 py-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 flex items-center gap-1.5">
                {parseImageUrls(value) && <ImageIcon size={11} />}
                {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim()}
              </p>
              <ResponseValue value={value} />
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare size={16} className="text-primary" />
            <p className="text-sm font-semibold text-foreground">
              {submission.adminNote ? 'Edit Note to Member' : 'Send a Note to Member'}
            </p>
            {submission.adminNote && (
              <Badge variant="outline" className="text-[10px] text-green-600 border-green-200">Note sent</Badge>
            )}
          </div>
          <Textarea
            placeholder="Write a thank you note or any feedback for the member…"
            value={note}
            onChange={e => setNote(e.target.value)}
            rows={3}
            className="text-sm resize-none"
          />
          <Button size="sm" className="w-full gap-2" onClick={handleSendNote} disabled={sending || !note.trim()}>
            <Send size={14} />
            {sending ? 'Sending…' : submission.adminNote ? 'Update Note' : 'Send Note'}
          </Button>
        </div>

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

/* ─── Form Submissions Panel ─── */
function FormSubmissionsPanel() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterForm, setFilterForm] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'New' | 'Reviewed'>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Submission | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await volunteerGetSubmissions({ status: filterStatus });
      setSubmissions(res.submissions);
      setForms(res.forms);
    } catch {
      toast.error('Failed to load submissions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (user) load(); }, [user, filterStatus]);

  const handleMarkReviewed = async (id: string) => {
    try {
      await volunteerUpdateStatus({ id, status: 'Reviewed' });
      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: 'Reviewed' } : s));
      toast.success('Marked as reviewed');
    } catch { toast.error('Failed to update status'); }
  };

  const handleMarkNew = async (id: string) => {
    try {
      await volunteerUpdateStatus({ id, status: 'New' });
      setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: 'New' } : s));
      toast.success('Marked as new');
    } catch { toast.error('Failed to update status'); }
  };

  const handleNoteSent = (id: string, note: string) => {
    setSubmissions(prev => prev.map(s =>
      s.id === id ? { ...s, adminNote: note, status: 'Reviewed' } : s
    ));
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, adminNote: note, status: 'Reviewed' } : prev);
  };

  const filtered = submissions.filter(s => {
    if (filterForm !== 'all' && s.formId !== filterForm) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(s.formName ?? '').toLowerCase().includes(q) ||
      String(s.submittedByEmail ?? '').toLowerCase().includes(q) ||
      String(s.submittedByName ?? '').toLowerCase().includes(q)
    );
  });

  const newCount = submissions.filter(s => s.status === 'New').length;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total', value: submissions.length, icon: '📋' },
          { label: 'New', value: newCount, icon: '🔔', highlight: newCount > 0 },
          { label: 'Reviewed', value: submissions.length - newCount, icon: '✅' },
        ].map(stat => (
          <div key={stat.label}
            className={`rounded-xl border px-4 py-3 flex items-center gap-3 ${stat.highlight ? 'border-amber-300 bg-amber-50' : 'border-border bg-card'}`}>
            <span className="text-xl">{stat.icon}</span>
            <div>
              <p className={`text-xl font-bold leading-none ${stat.highlight ? 'text-amber-700' : 'text-foreground'}`}>{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[160px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search by name, email…" className="pl-8 h-9 text-sm" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={filterForm} onValueChange={setFilterForm}>
          <SelectTrigger className="h-9 text-sm w-48"><SelectValue placeholder="All forms" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Forms</SelectItem>
            {forms.map(f => <SelectItem key={f.id} value={f.id}>{String(f.formName)}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={v => setFilterStatus(v as 'all' | 'New' | 'Reviewed')}>
          <SelectTrigger className="h-9 text-sm w-36"><SelectValue /></SelectTrigger>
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

      {/* Cards */}
      {loading ? (
        <div className="space-y-3">{Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-14 text-muted-foreground border border-dashed border-border rounded-xl">
          <ClipboardList size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No submissions found</p>
          <p className="text-sm mt-1">Form submissions will appear here for you to review.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(s => (
            <Card key={s.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="flex items-center gap-4 p-4">
                <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.status === 'Reviewed' ? 'bg-green-500' : 'bg-amber-500'}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm text-foreground truncate">
                      {String(s.submittedByName ?? s.submittedByEmail ?? 'Anonymous')}
                    </span>
                    <Badge variant="outline" className="text-[10px]">{String(s.formName)}</Badge>
                    {s.adminNote && <span title="Note sent" className="text-primary"><MessageSquare size={13} /></span>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {s.submittedAt ? (() => { try { return format(new Date(s.submittedAt), 'dd MMM yyyy, h:mm a'); } catch { return '—'; } })() : '—'}
                    {s.submittedByEmail && s.submittedByName ? ` · ${String(s.submittedByEmail)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {s.status === 'New' ? (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-green-600" title="Mark reviewed" onClick={() => handleMarkReviewed(s.id)}>
                      <CheckCircle2 size={15} />
                    </Button>
                  ) : (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-amber-600" title="Mark as new" onClick={() => handleMarkNew(s.id)}>
                      <Clock size={15} />
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" className="h-8 w-8" title="View details" onClick={() => setSelected(s)}>
                    <Eye size={15} />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <SubmissionDetailDialog
        submission={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
        onMarkReviewed={handleMarkReviewed}
        onNoteSent={handleNoteSent}
      />
    </div>
  );
}

/* ─── Main Volunteer Page with Sub-menu ─── */
const TABS = [
  { key: 'submissions', label: 'Form Submissions', icon: <ClipboardList size={15} /> },
  { key: 'zones', label: 'Zone-wise Members', icon: <MapPin size={15} /> },
] as const;

type TabKey = typeof TABS[number]['key'];

export default function VolunteerPage() {
  const { user, isLoading, loginWithRedirect } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [error, setError] = useState('');
  const [volunteerName, setVolunteerName] = useState('');

  const activeTab = (searchParams.get('tab') as TabKey) || 'submissions';
  const setActiveTab = (tab: TabKey) => setSearchParams({ tab });

  useEffect(() => {
    if (!isLoading && !user) loginWithRedirect({ redirectUrl: window.location.href });
  }, [isLoading, user, loginWithRedirect]);

  // Quick check volunteer access
  useEffect(() => {
    if (!user) return;
    const role = user.role;
    if (role === 'Admin' || role === 'Super Admin') {
      setVolunteerName(user.firstName || user.email);
      return;
    }
    // For non-admin users, the endpoint itself will check volunteer role
    // We'll just set the name
    setVolunteerName(user.firstName || user.email);
  }, [user]);

  if (isLoading || !user) return null;

  if (error) {
    return (
      <div className="container mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
          <HandHeart size={28} className="text-destructive" />
        </div>
        <h1 className="text-xl font-bold text-foreground">Access Restricted</h1>
        <p className="text-muted-foreground mt-2">{error}</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <HandHeart size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Volunteer Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome, {volunteerName}! Manage submissions and view zone-wise members.
          </p>
        </div>
      </div>

      {/* Sub-menu tabs */}
      <div className="flex gap-1 p-1 bg-muted/50 rounded-xl mb-6 border border-border">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-background text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'submissions' && <FormSubmissionsPanel />}
      {activeTab === 'zones' && <ZoneMembersPanel />}
    </div>
  );
}
