import { useEffect, useState } from 'react';
import { getSports, adminGetSportsRules, adminSaveSportsRules } from 'zite-endpoints-sdk';
import type { GetSportsOutputType } from 'zite-endpoints-sdk';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { BookOpen, CheckCircle2, Clock, Save, ShieldCheck } from 'lucide-react';
import { MarkdownEditor } from '@/components/markdown-editor';
import { Markdown } from '@/components/markdown';

type Sport = GetSportsOutputType['sports'][0];

export default function SportsRulesPanel({ isAdmin }: { isAdmin: boolean }) {
  const [sports, setSports] = useState<Sport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSport, setSelectedSport] = useState<string>('');
  const [rules, setRules] = useState('');
  const [rulesStatus, setRulesStatus] = useState('Draft');
  const [rulesUpdatedBy, setRulesUpdatedBy] = useState('');
  const [loadingRules, setLoadingRules] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSports({}).then(r => {
      setSports(r.sports);
      if (r.sports.length > 0) setSelectedSport(r.sports[0].id);
    }).catch(() => toast.error('Failed to load sports')).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedSport) return;
    setLoadingRules(true);
    adminGetSportsRules({ sportId: selectedSport })
      .then(r => { setRules(r.rules); setRulesStatus(r.rulesStatus); setRulesUpdatedBy(r.rulesUpdatedBy); })
      .catch(() => { setRules(''); setRulesStatus('Draft'); })
      .finally(() => setLoadingRules(false));
  }, [selectedSport]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await adminSaveSportsRules({ sportId: selectedSport, rules, action: 'save' });
      toast.success(isAdmin ? 'Rules saved & approved!' : 'Rules submitted for admin approval!');
      setRulesStatus(isAdmin ? 'Approved' : 'Pending Approval');
    } catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const handleApprove = async () => {
    setSaving(true);
    try {
      await adminSaveSportsRules({ sportId: selectedSport, rules, action: 'approve' });
      toast.success('Rules approved and published!');
      setRulesStatus('Approved');
    } catch (e: any) { toast.error(e.message || 'Failed'); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>;

  if (sports.length === 0) {
    return (
      <div className="text-center py-12 border border-dashed border-border rounded-xl text-muted-foreground">
        <BookOpen size={36} className="mx-auto mb-3 opacity-30" />
        <p>No sports configured yet. Add sports first.</p>
      </div>
    );
  }

  const currentSport = sports.find(s => s.id === selectedSport);

  return (
    <div>
      {/* Sport selector tabs */}
      <Tabs value={selectedSport} onValueChange={setSelectedSport}>
        <TabsList className="flex-wrap h-auto gap-1 mb-4">
          {sports.map(s => (
            <TabsTrigger key={s.id} value={s.id} className="gap-1">
              {s.emoji} {s.sportName}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {loadingRules ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : (
        <div className="space-y-4">
          {/* Status bar */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50 border border-border">
            <div className="flex items-center gap-2">
              <RulesStatusBadge status={rulesStatus} />
              {rulesUpdatedBy && <span className="text-xs text-muted-foreground">Last updated by {rulesUpdatedBy}</span>}
            </div>
            <div className="flex gap-2">
              {isAdmin && rulesStatus === 'Pending Approval' && (
                <Button size="sm" variant="outline" className="gap-1.5 text-green-600 border-green-200 hover:bg-green-50" onClick={handleApprove} disabled={saving}>
                  <ShieldCheck size={13} /> Approve & Publish
                </Button>
              )}
              <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
                <Save size={13} /> {saving ? 'Saving…' : isAdmin ? 'Save & Publish' : 'Submit for Approval'}
              </Button>
            </div>
          </div>

          {/* Info box for organisers */}
          {!isAdmin && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-700">
              📋 As an organiser, your rules updates will be sent to an Admin for approval before being published publicly.
            </div>
          )}

          {/* Editor */}
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-2 border-b border-border bg-muted/30">
              <p className="text-xs font-semibold text-foreground">
                {currentSport?.emoji} {currentSport?.sportName} — Rules & Guidelines
              </p>
            </div>
            <div className="min-h-[300px]">
              <MarkdownEditor
                content={rules}
                onChange={setRules}
                placeholder={`Write the rules and guidelines for ${currentSport?.sportName ?? 'this sport'}...\n\nExample:\n# General Rules\n- Rule 1\n- Rule 2\n\n# Match Format\n- Format details here\n\n# Player Conduct\n- Conduct guidelines`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RulesStatusBadge({ status }: { status: string }) {
  if (status === 'Approved') return <span className="flex items-center gap-1 text-xs font-medium text-green-600 bg-green-100 px-2 py-1 rounded-full"><CheckCircle2 size={11} /> Published</span>;
  if (status === 'Pending Approval') return <span className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-100 px-2 py-1 rounded-full"><Clock size={11} /> Pending Approval</span>;
  return <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">Draft</span>;
}
