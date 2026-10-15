import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Wand2, Check, X, Trash2, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { adminMatchLabGetAll, adminMatchLabGenerate, adminMatchLabAction } from 'zitejs/api';
import type { AdminMatchLabGetAllOutputType, AdminMatchLabActionInputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Textarea } from '@project/components/ui/textarea';
import { Badge } from '@project/components/ui/badge';
import { Checkbox } from '@project/components/ui/checkbox';
import { Switch } from '@project/components/ui/switch';
import { Skeleton } from '@project/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@project/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';

type Data = AdminMatchLabGetAllOutputType;
type Match = Data['matches'][0];

function useAction(reload: () => void) {
  const [busy, setBusy] = useState(false);
  const run = async (input: AdminMatchLabActionInputType, msg: string) => {
    setBusy(true);
    try { await adminMatchLabAction(input); toast.success(msg); reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); }
    finally { setBusy(false); }
  };
  return { busy, run };
}

function MatchRow({ m, selectable, checked, onCheck }: { m: Match; selectable?: boolean; checked?: boolean; onCheck?: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3">
      {selectable && <Checkbox checked={checked} onCheckedChange={v => onCheck?.(!!v)} className="mt-1" />}
      <div className="flex-1 min-w-0 text-sm">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold">#{m.matchNo} {m.aName || m.aEmail} ↔ {m.bName || m.bEmail}</span>
          <Badge variant="secondary">{m.status}</Badge><span className="text-xs text-muted-foreground">Score {m.score} · {m.weekLabel}</span>
        </div>
        {m.sharedHighlights && <p className="text-muted-foreground text-xs mt-1">{m.sharedHighlights}</p>}
        {m.status !== 'Pending Review' && <p className="text-xs mt-1">A: {m.aDecision}{m.aReason && ` — “${m.aReason}”`} · B: {m.bDecision}{m.bReason && ` — “${m.bReason}”`}</p>}
      </div>
    </div>
  );
}

function ReviewTab({ data, reload }: { data: Data; reload: () => void }) {
  const pending = data.matches.filter(m => m.status === 'Pending Review');
  const [sel, setSel] = useState<string[]>([]);
  const { busy, run } = useAction(() => { setSel([]); reload(); });
  if (!pending.length) return <p className="text-muted-foreground py-8 text-center">Nothing waiting for review. Generate this week's matches above.</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">
        <Button size="sm" variant="outline" onClick={() => setSel(sel.length === pending.length ? [] : pending.map(m => m.id))}>{sel.length === pending.length ? 'Clear' : 'Select all'}</Button>
        <Button size="sm" disabled={!sel.length || busy} onClick={() => run({ action: 'approveMatches', ids: sel }, 'Shared with members')}><Check className="w-4 h-4 mr-1" />Approve & share ({sel.length})</Button>
        <Button size="sm" variant="destructive" disabled={!sel.length || busy} onClick={() => run({ action: 'rejectMatches', ids: sel }, 'Rejected')}><X className="w-4 h-4 mr-1" />Reject ({sel.length})</Button>
      </div>
      {pending.map(m => <MatchRow key={m.id} m={m} selectable checked={sel.includes(m.id)} onCheck={v => setSel(s => v ? [...s, m.id] : s.filter(x => x !== m.id))} />)}
    </div>
  );
}

function AllMatchesTab({ data, reload }: { data: Data; reload: () => void }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const { busy, run } = useAction(reload);
  const list = useMemo(() => data.matches.filter(m =>
    (status === 'all' || m.status === status) && `${m.aName} ${m.bName} ${m.aEmail} ${m.bEmail} ${m.weekLabel}`.toLowerCase().includes(q.toLowerCase())), [data, q, status]);
  const pageItems = list.slice(page * 20, page * 20 + 20);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Search name, email, week…" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} className="max-w-xs" />
        <Select value={status} onValueChange={v => { setStatus(v); setPage(0); }}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{['all', 'Pending Review', 'Shared', 'Active', 'Continuing', 'Declined', 'Closed', 'Admin Rejected'].map(s => <SelectItem key={s} value={s}>{s === 'all' ? 'All statuses' : s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {pageItems.map(m => (
        <div key={m.id} className="flex gap-2 items-start">
          <div className="flex-1"><MatchRow m={m} /></div>
          {['Active', 'Continuing', 'Shared'].includes(m.status) && <Button size="sm" variant="outline" disabled={busy} onClick={() => run({ action: 'closeMatch', ids: [m.id] }, 'Match closed')}>Close</Button>}
        </div>
      ))}
      {!list.length && <p className="text-muted-foreground text-center py-6">No matches found.</p>}
      {list.length > 20 && (
        <div className="flex justify-between items-center text-sm">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span>Page {page + 1} of {Math.ceil(list.length / 20)}</span>
          <Button size="sm" variant="outline" disabled={(page + 1) * 20 >= list.length} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}

function PromptsTab({ data, reload }: { data: Data; reload: () => void }) {
  const blank = { week: 'Week 1', title: '', prompt: '', active: true };
  const [draft, setDraft] = useState<{ id?: string; week: string; title: string; prompt: string; active: boolean }>(blank);
  const { busy, run } = useAction(() => { setDraft(blank); reload(); });
  const valid = draft.title.trim() && draft.prompt.trim();
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="space-y-2">
        {data.prompts.map(p => (
          <div key={p.id} className="rounded-xl border border-border bg-card p-3 text-sm flex gap-2">
            <button className="flex-1 text-left" onClick={() => setDraft(p)}>
              <span className="text-xs text-primary font-semibold">{p.week}</span>{!p.active && <span className="text-xs text-muted-foreground"> · hidden</span>}
              <p className="font-medium">{p.title}</p><p className="text-muted-foreground">{p.prompt}</p>
            </button>
            <Button size="icon" variant="ghost" disabled={busy} onClick={() => run({ action: 'deletePrompt', ids: [p.id] }, 'Prompt deleted')}><Trash2 className="w-4 h-4" /></Button>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-border bg-card p-4 space-y-3 h-fit">
        <p className="font-semibold text-sm">{draft.id ? 'Edit prompt' : 'New prompt'}</p>
        <Select value={draft.week} onValueChange={v => setDraft(d => ({ ...d, week: v }))}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{['Week 1', 'Week 2', 'Week 3'].map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}</SelectContent>
        </Select>
        <Input placeholder="Title" value={draft.title} onChange={e => setDraft(d => ({ ...d, title: e.target.value }))} />
        <Textarea placeholder="Prompt / task" rows={3} value={draft.prompt} onChange={e => setDraft(d => ({ ...d, prompt: e.target.value }))} />
        <label className="flex items-center gap-2 text-sm"><Switch checked={draft.active} onCheckedChange={v => setDraft(d => ({ ...d, active: v }))} />Visible to members</label>
        <div className="flex gap-2">
          <Button size="sm" disabled={!valid || busy} onClick={() => run({ action: 'savePrompt', prompt: draft }, 'Prompt saved')}><Plus className="w-4 h-4 mr-1" />Save</Button>
          {draft.id && <Button size="sm" variant="outline" onClick={() => setDraft(blank)}>Cancel</Button>}
        </div>
      </div>
    </div>
  );
}

function ReportsTab({ data, reload }: { data: Data; reload: () => void }) {
  const { busy, run } = useAction(reload);
  const matchNo = new Map(data.matches.map(m => [m.id, m]));
  if (!data.reports.length) return <p className="text-muted-foreground py-8 text-center">No reports. 🙏</p>;
  return (
    <div className="space-y-2">
      {data.reports.map(r => {
        const m = matchNo.get(r.matchId);
        return (
          <div key={r.id} className="rounded-xl border border-border bg-card p-3 text-sm flex flex-wrap gap-3 items-start">
            <div className="flex-1 min-w-[200px]">
              <p className="font-semibold">{r.reason} <Badge variant={r.status === 'Open' ? 'destructive' : 'secondary'}>{r.status}</Badge></p>
              <p className="text-xs text-muted-foreground">By {r.reporterEmail} · Match #{m?.matchNo} ({m?.aName} ↔ {m?.bName}){r.reportedAt && ` · ${format(new Date(r.reportedAt), 'd MMM, p')}`}</p>
              {r.details && <p className="mt-1">{r.details}</p>}
            </div>
            <Select value={r.status} onValueChange={v => run({ action: 'updateReport', ids: [r.id], reportStatus: v }, 'Report updated')} disabled={busy}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>{['Open', 'Reviewing', 'Resolved'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            {m && ['Active', 'Continuing', 'Shared'].includes(m.status) && <Button size="sm" variant="outline" disabled={busy} onClick={() => run({ action: 'closeMatch', ids: [m.id] }, 'Match closed')}>Close match</Button>}
          </div>
        );
      })}
    </div>
  );
}

export default function MatchLabAdminPanel() {
  const [data, setData] = useState<Data | null>(null);
  const [week, setWeek] = useState(`Week of ${format(new Date(), 'd MMM yyyy')}`);
  const [generating, setGenerating] = useState(false);
  const reload = useCallback(() => { adminMatchLabGetAll({}).then(setData).catch(e => toast.error(e.message)); }, []);
  useEffect(() => { reload(); }, [reload]);

  const generate = async () => {
    setGenerating(true);
    try { const r = await adminMatchLabGenerate({ weekLabel: week }); toast.success(`${r.created} matches created from ${r.participants} participants — review below`); reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); }
    finally { setGenerating(false); }
  };

  if (!data) return <Skeleton className="h-64 rounded-xl" />;
  const count = (s: string) => data.matches.filter(m => m.status === s).length;
  const openReports = data.reports.filter(r => r.status === 'Open').length;
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Fun Match Lab</h2>
        <p className="text-sm text-muted-foreground">Generate weekly matches, review them before members see them, manage journey prompts and safety reports.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[['Participants', data.participants.filter(p => p.active).length], ['To review', count('Pending Review')], ['Awaiting decision', count('Shared')], ['Active', count('Active') + count('Continuing')], ['Open reports', openReports]].map(([l, v]) => (
          <div key={l} className="rounded-xl border border-border bg-card p-3"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-muted-foreground">{l}</p></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 items-center rounded-xl border border-border bg-card p-3">
        <Input value={week} onChange={e => setWeek(e.target.value)} className="max-w-xs" />
        <Button onClick={generate} disabled={generating || !week.trim()}>{generating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Wand2 className="w-4 h-4 mr-2" />}Generate this week's matches</Button>
        <p className="text-xs text-muted-foreground w-full">Up to 3 per person, scored on shared hobbies, lifestyle, personality and area. Never repeats past pairs; rejection reasons tune each person's weights.</p>
      </div>
      <Tabs defaultValue="review">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="review">Review ({count('Pending Review')})</TabsTrigger>
          <TabsTrigger value="all">All matches</TabsTrigger>
          <TabsTrigger value="prompts">Journey prompts</TabsTrigger>
          <TabsTrigger value="reports">Reports ({openReports})</TabsTrigger>
        </TabsList>
        <TabsContent value="review"><ReviewTab data={data} reload={reload} /></TabsContent>
        <TabsContent value="all"><AllMatchesTab data={data} reload={reload} /></TabsContent>
        <TabsContent value="prompts"><PromptsTab data={data} reload={reload} /></TabsContent>
        <TabsContent value="reports"><ReportsTab data={data} reload={reload} /></TabsContent>
      </Tabs>
    </div>
  );
}
