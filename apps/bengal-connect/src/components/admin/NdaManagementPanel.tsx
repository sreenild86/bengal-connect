import { useEffect, useState, useCallback } from 'react';
import {
  superAdminGetNda, superAdminSaveNdaContent, superAdminDispatchNda,
  superAdminApproveNda, superAdminGetNdaTargets, superAdminDeleteNda,
} from 'zitejs/api';
import type { SuperAdminGetNdaOutputType, SuperAdminGetNdaTargetsOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Textarea } from '@project/components/ui/textarea';
import { Badge } from '@project/components/ui/badge';
import { Skeleton } from '@project/components/ui/skeleton';
import { Checkbox } from '@project/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  FileText, Send, CheckCircle2, XCircle, Clock, RefreshCw,
  Save, Shield, Users, Search, Loader2, Trash2,
} from 'lucide-react';
import { Input } from '@project/components/ui/input';

type Agreement = SuperAdminGetNdaOutputType['agreements'][0];
type Target = SuperAdminGetNdaTargetsOutputType['targets'][0];

const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  Pending:  { label: 'Pending',  cls: 'bg-amber-100 text-amber-800 border-amber-200',  icon: <Clock size={11} /> },
  Signed:   { label: 'Signed',   cls: 'bg-blue-100 text-blue-800 border-blue-200',      icon: <FileText size={11} /> },
  Approved: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', icon: <CheckCircle2 size={11} /> },
  Rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-800 border-red-200',         icon: <XCircle size={11} /> },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.Pending;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.cls}`}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

function fmtDate(iso?: string) {
  if (!iso) return '—';
  try { return format(new Date(iso), 'MMM d, yyyy h:mm a'); } catch { return '—'; }
}

/* ── NDA Content Editor ─────────────────────────────────────────────── */
function NdaContentTab({ content, onSave }: { content: string; onSave: () => void }) {
  const [text, setText] = useState(content);
  const [saving, setSaving] = useState(false);
  const isDirty = text !== content;

  useEffect(() => { setText(content); }, [content]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await superAdminSaveNdaContent({ content: text });
      toast.success('NDA content saved!');
      onSave();
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-foreground">NDA Document Content</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Write the Non-Disclosure Agreement text that Admins and Volunteers must read and sign.</p>
        </div>
        {isDirty && (
          <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
            <Save size={13} /> {saving ? 'Saving…' : 'Save'}
          </Button>
        )}
      </div>

      <Textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={`NON-DISCLOSURE AGREEMENT (NDA)\n\nThis Non-Disclosure Agreement ("Agreement") is entered into by and between Bongo Buddies in Bengaluru ("Community") and the undersigned member ("Recipient").\n\n1. CONFIDENTIAL INFORMATION\nThe Recipient agrees to keep all member personal data (phone numbers, email addresses, home addresses, and other contact information) strictly confidential.\n\n2. PURPOSE\nThe confidential information may only be used for official community purposes as directed by the Community administrators.\n\n3. OBLIGATIONS\n- The Recipient shall not share, copy, or distribute member personal data to any third party.\n- The Recipient shall not use member data for personal, commercial, or any unauthorized purposes.\n- The Recipient shall immediately report any breach of this agreement to the Super Admin.\n\n4. DURATION\nThis agreement remains in effect as long as the Recipient holds an Admin or Volunteer role within the Community.\n\n5. CONSEQUENCES OF BREACH\nViolation of this agreement may result in immediate removal of data access privileges, role revocation, and potential removal from the community.\n\nBy signing this agreement, the Recipient acknowledges that they have read, understood, and agree to be bound by the terms stated above.`}
        rows={18}
        className="font-mono text-sm leading-relaxed resize-y"
      />

      {!text.trim() && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠️ Please write the NDA content before dispatching it to members.
        </div>
      )}
    </div>
  );
}

/* ── Dispatch NDA Dialog ────────────────────────────────────────────── */
function DispatchDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [targets, setTargets] = useState<Target[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dispatching, setDispatching] = useState(false);
  const [search, setSearch] = useState('');
  const [showDispatched, setShowDispatched] = useState(false);

  useEffect(() => {
    superAdminGetNdaTargets({}).then(r => setTargets(r.targets)).catch(() => toast.error('Failed to load targets')).finally(() => setLoading(false));
  }, []);

  const eligible = targets.filter(t => !t.hasNda);
  const filtered = eligible.filter(t => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return t.name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q) || t.role.toLowerCase().includes(q);
  });

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map(t => t.email)));
  };

  const toggle = (email: string) => {
    const next = new Set(selected);
    if (next.has(email)) next.delete(email); else next.add(email);
    setSelected(next);
  };

  const handleDispatch = async () => {
    if (selected.size === 0) return;
    setDispatching(true);
    try {
      const res = await superAdminDispatchNda({ targetEmails: Array.from(selected) });
      toast.success(`Dispatched NDA to ${res.dispatched} member${res.dispatched !== 1 ? 's' : ''}${res.skipped > 0 ? ` (${res.skipped} skipped)` : ''}`);
      onDone();
      onClose();
    } catch { toast.error('Failed to dispatch'); }
    finally { setDispatching(false); }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] sm:max-h-[80vh] flex flex-col p-4 sm:p-6 gap-0">
        <DialogHeader className="pb-3">
          <DialogTitle className="flex items-center gap-2"><Send size={16} /> Dispatch NDA</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-2 py-4">{[1,2,3].map(i => <Skeleton key={i} className="h-12 rounded-lg" />)}</div>
        ) : eligible.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <CheckCircle2 size={32} className="mx-auto mb-2 opacity-40" />
            <p className="font-medium">All eligible members already have NDAs</p>
            <p className="text-sm mt-1">No new Admins or Volunteers to dispatch to.</p>
          </div>
        ) : (
          <>
            <div className="relative mb-2">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Search by name, email…" value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
            </div>

            <div className="flex items-center justify-between mb-2">
              <button onClick={toggleAll} className="text-xs text-primary hover:underline">
                {selected.size === filtered.length ? 'Deselect all' : 'Select all'}
              </button>
              <span className="text-xs text-muted-foreground">{selected.size} selected</span>
            </div>

            {/* Compact table for eligible members */}
            <div className="flex-1 overflow-y-auto min-h-0 max-h-[35vh] sm:max-h-[40vh] border border-border rounded-lg">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm z-10">
                  <tr className="border-b border-border">
                    <th className="w-8 px-2 py-2 text-center">
                      <Checkbox
                        checked={filtered.length > 0 && selected.size === filtered.length}
                        onCheckedChange={toggleAll}
                      />
                    </th>
                    <th className="text-left px-2 py-2 text-xs font-semibold text-muted-foreground">Name</th>
                    <th className="text-left px-2 py-2 text-xs font-semibold text-muted-foreground hidden sm:table-cell">Email</th>
                    <th className="text-left px-2 py-2 text-xs font-semibold text-muted-foreground">Role</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((t, idx) => (
                    <tr
                      key={t.email}
                      onClick={() => toggle(t.email)}
                      className={`border-b border-border last:border-0 cursor-pointer transition-colors ${
                        selected.has(t.email) ? 'bg-primary/5' : idx % 2 === 0 ? 'bg-card' : 'bg-muted/20'
                      } hover:bg-primary/10`}
                    >
                      <td className="w-8 px-2 py-2 text-center">
                        <Checkbox checked={selected.has(t.email)} />
                      </td>
                      <td className="px-2 py-2">
                        <p className="font-medium text-foreground truncate max-w-[140px] sm:max-w-none">{t.name}</p>
                        <p className="text-[10px] text-muted-foreground truncate sm:hidden">{t.email}</p>
                      </td>
                      <td className="px-2 py-2 text-muted-foreground truncate max-w-[160px] hidden sm:table-cell text-xs">{t.email}</td>
                      <td className="px-2 py-2">
                        <Badge variant="outline" className="text-[10px]">{t.role}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Already dispatched — collapsible */}
            {targets.some(t => t.hasNda) && (
              <div className="mt-3 pt-3 border-t border-border">
                <button
                  onClick={() => setShowDispatched(prev => !prev)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
                >
                  <CheckCircle2 size={12} className="shrink-0" />
                  <span>Already dispatched ({targets.filter(t => t.hasNda).length})</span>
                  <span className="ml-auto text-[10px]">{showDispatched ? '▲ Hide' : '▼ Show'}</span>
                </button>
                {showDispatched && (
                  <div className="flex flex-wrap gap-1.5 mt-2 max-h-[12vh] overflow-y-auto">
                    {targets.filter(t => t.hasNda).map(t => (
                      <span key={t.email} className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground">
                        {t.name} • {t.ndaStatus}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border mt-3">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={handleDispatch} disabled={dispatching || selected.size === 0} className="gap-1.5">
                {dispatching ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                {dispatching ? 'Dispatching…' : `Dispatch to ${selected.size}`}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ── Agreements Table ───────────────────────────────────────────────── */
function AgreementsTable({ agreements, onRefresh }: { agreements: Agreement[]; onRefresh: () => void }) {
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject'>('approve');
  const [acting, setActing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = agreements.filter(a => filter === 'all' || a.status === filter);
  const signedCount = agreements.filter(a => a.status === 'Signed').length;

  const handleAction = async () => {
    if (!actionId) return;
    setActing(true);
    try {
      await superAdminApproveNda({ agreementId: actionId, action: actionType });
      toast.success(actionType === 'approve' ? 'NDA approved! PDA role assigned.' : 'NDA rejected.');
      onRefresh();
    } catch (e: any) { toast.error(e?.message ?? 'Failed'); }
    finally { setActing(false); setActionId(null); }
  };

  return (
    <div className="space-y-3">
      {signedCount > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 flex items-center gap-2">
          <FileText size={16} />
          <span><strong>{signedCount}</strong> signed NDA{signedCount !== 1 ? 's' : ''} awaiting your approval</span>
        </div>
      )}

      <div className="flex items-center gap-2">
        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
          className="h-8 rounded-md border border-border bg-background px-3 text-xs text-foreground"
        >
          <option value="all">All ({agreements.length})</option>
          <option value="Signed">Signed ({agreements.filter(a => a.status === 'Signed').length})</option>
          <option value="Pending">Pending ({agreements.filter(a => a.status === 'Pending').length})</option>
          <option value="Approved">Approved ({agreements.filter(a => a.status === 'Approved').length})</option>
          <option value="Rejected">Rejected ({agreements.filter(a => a.status === 'Rejected').length})</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
          <FileText size={36} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No NDA agreements yet</p>
          <p className="text-sm mt-1">Dispatch NDAs to Admins and Volunteers to get started</p>
        </div>
      ) : (
        <div className="border border-border rounded-xl overflow-hidden bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/60 border-b border-border">
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Member</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground hidden sm:table-cell">Role</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground hidden md:table-cell">Timeline</th>
                  <th className="text-right px-4 py-2.5 font-semibold text-xs uppercase tracking-wider text-muted-foreground w-32">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a, idx) => (
                  <tr key={a.id} className={`border-b border-border last:border-0 transition-colors ${a.status === 'Signed' ? 'bg-blue-50/50' : idx % 2 === 0 ? 'bg-card' : 'bg-muted/20'}`}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{a.memberName}</p>
                      <p className="text-xs text-muted-foreground">{a.memberEmail}</p>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <Badge variant="outline" className="text-xs">{a.memberRole}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <div className="space-y-0.5 text-xs text-muted-foreground">
                        <p>Sent: {fmtDate(a.dispatchedAt)}</p>
                        {a.signedAt && <p>Signed: {fmtDate(a.signedAt)}</p>}
                        {a.approvedAt && <p>{a.status === 'Rejected' ? 'Rejected' : 'Approved'}: {fmtDate(a.approvedAt)}</p>}
                        {a.approvedBy && <p>By: {a.approvedBy}</p>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {a.status === 'Signed' && (
                          <>
                            <Button size="sm" className="h-7 text-xs gap-1" onClick={() => { setActionId(a.id); setActionType('approve'); }}>
                              <CheckCircle2 size={12} /> Approve
                            </Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs text-destructive hover:text-destructive gap-1" onClick={() => { setActionId(a.id); setActionType('reject'); }}>
                              <XCircle size={12} /> Reject
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive" onClick={() => setDeleteId(a.id)}>
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AlertDialog open={!!actionId} onOpenChange={o => { if (!acting && !o) setActionId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{actionType === 'approve' ? 'Approve NDA?' : 'Reject NDA?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {actionType === 'approve'
                ? 'Approving this NDA will automatically assign the PDA (Public Data Access) role, granting access to unmasked member data.'
                : 'Rejecting this NDA means the member will not get data access. They can be re-dispatched later.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleAction}
              disabled={acting}
              className={actionType === 'reject' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : ''}
            >
              {acting ? 'Processing…' : (actionType === 'approve' ? 'Approve & Assign PDA' : 'Reject')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteId} onOpenChange={o => { if (!deleting && !o) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete NDA Agreement?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const target = agreements.find(a => a.id === deleteId);
                const isApproved = target?.status === 'Approved';
                return isApproved
                  ? `This will permanently delete the NDA for ${target?.memberName} and automatically remove their PDA (data access) role.`
                  : `This will permanently delete the NDA for ${target?.memberName ?? 'this member'}. They can be re-dispatched a new NDA later.`;
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deleteId) return;
                setDeleting(true);
                try {
                  await superAdminDeleteNda({ agreementId: deleteId });
                  toast.success('NDA agreement deleted');
                  onRefresh();
                } catch (e: any) { toast.error(e?.message ?? 'Failed to delete'); }
                finally { setDeleting(false); setDeleteId(null); }
              }}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ── Main Panel ─────────────────────────────────────────────────────── */
export default function NdaManagementPanel() {
  const [ndaContent, setNdaContent] = useState('');
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDispatch, setShowDispatch] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await superAdminGetNda({});
      setNdaContent(res.ndaContent);
      setAgreements(res.agreements);
    } catch { toast.error('Failed to load NDA data'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><FileText size={18} /> NDA Management</h2>
          <p className="text-sm text-muted-foreground">Create, dispatch, and approve Non-Disclosure Agreements for data access</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={load} className="gap-1.5">
            <RefreshCw size={13} /> Refresh
          </Button>
          <Button size="sm" onClick={() => setShowDispatch(true)} disabled={!ndaContent.trim()} className="gap-1.5">
            <Send size={13} /> Dispatch NDA
          </Button>
        </div>
      </div>

      <Tabs defaultValue="agreements">
        <TabsList>
          <TabsTrigger value="agreements" className="gap-1.5"><Users size={13} /> Agreements ({agreements.length})</TabsTrigger>
          <TabsTrigger value="content" className="gap-1.5"><FileText size={13} /> NDA Content</TabsTrigger>
        </TabsList>

        <TabsContent value="agreements" className="mt-4">
          <AgreementsTable agreements={agreements} onRefresh={load} />
        </TabsContent>

        <TabsContent value="content" className="mt-4">
          <NdaContentTab content={ndaContent} onSave={load} />
        </TabsContent>
      </Tabs>

      {showDispatch && <DispatchDialog onClose={() => setShowDispatch(false)} onDone={load} />}
    </div>
  );
}
